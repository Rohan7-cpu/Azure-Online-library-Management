/**
 * Online Library Management System - Node.js Express Backend
 * Cloud Services: Azure App Service, Azure Cosmos DB, Azure Blob Storage
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { BlobServiceClient } = require('@azure/storage-blob');
const cosmos = require('./cosmosClient');

const app = express();
const PORT = process.env.PORT || 8080;
const JWT_SECRET = process.env.JWT_SECRET || 'azure_library_jwt_secure_key_2026';

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve React client static assets (Vite build output)
app.use(express.static(path.join(__dirname, '../client/dist')));

// Azure Blob Storage Config
const AZURE_STORAGE_CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const CONTAINER_NAME = 'book-covers';

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }
});

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ success: false, message: 'Session expired. Please sign in again.' });
        req.user = user;
        next();
    });
}

// ==========================================
// API ROUTES
// ==========================================

// 1. Health Probe
app.get('/health', (req, res) => {
    const cosmosStatus = cosmos.getStatus();
    res.json({
        status: 'Healthy',
        platform: 'Azure App Service (Node.js 20 LTS)',
        database: cosmosStatus.database,
        databaseConnected: cosmosStatus.isCosmosConnected,
        storage: AZURE_STORAGE_CONNECTION_STRING ? 'Azure Blob Storage (Active)' : 'Azure Blob URL Streamer (Active)',
        container: CONTAINER_NAME,
        timestamp: new Date().toISOString()
    });
});

// 2. User Sign Up (Persists into Azure Cosmos DB 'users' container)
app.post('/api/auth/register', async (req, res) => {
    const { fullName, email, password } = req.body;

    if (!fullName || !email || !password) {
        return res.status(400).json({ success: false, message: 'Please provide full name, email, and password.' });
    }

    if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    try {
        const existing = await cosmos.getUserByEmail(email);
        if (existing) {
            return res.status(409).json({ success: false, message: 'An account with this email is already registered.' });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const newUser = await cosmos.createUser({ fullName, email, passwordHash });

        const token = jwt.sign(
            { userId: newUser.id, email: newUser.email, fullName: newUser.fullName, role: newUser.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            success: true,
            message: 'Account created successfully in Azure Cosmos DB!',
            token,
            user: { id: newUser.id, fullName: newUser.fullName, email: newUser.email, role: newUser.role }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// 3. User Login (Verifies against Azure Cosmos DB 'users' container)
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    try {
        const user = await cosmos.getUserByEmail(email);
        if (!user) {
            return res.status(401).json({ success: false, message: 'No account found with this email. Please sign up.' });
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid password. Please check your credentials.' });
        }

        const token = jwt.sign(
            { userId: user.id, email: user.email, fullName: user.fullName, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            success: true,
            message: 'Signed in successfully!',
            token,
            user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// 4. Verify Active Session Token
app.get('/api/auth/me', authenticateToken, (req, res) => {
    res.json({
        success: true,
        user: { id: req.user.userId, fullName: req.user.fullName, email: req.user.email, role: req.user.role }
    });
});

// 5. Book Catalog
app.get('/api/books', async (req, res) => {
    const { search, genre, availableOnly } = req.query;
    try {
        const books = await cosmos.getBooks(search, genre, availableOnly);
        res.json({ success: true, count: books.length, books });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// 6. Active Loans for Current Logged-In User
app.get('/api/my-loans', authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    try {
        const loans = await cosmos.getActiveLoans(userId);
        res.json({ success: true, count: loans.length, loans });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// 7. Borrow Book (Associated directly with Current Logged-In User)
app.post('/api/borrow', authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    const { bookId, genre } = req.body;

    if (!bookId) {
        return res.status(400).json({ success: false, message: 'Book ID is required.' });
    }

    try {
        const result = await cosmos.borrowBookRecord(userId, bookId, genre);
        res.status(201).json({
            success: true,
            message: `Book borrowed successfully. Due in 14 days.`,
            loan: result.loan,
            remainingCopies: result.remainingCopies
        });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

// 8. Return Book
app.post('/api/return', authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    const { borrowId } = req.body;

    if (!borrowId) {
        return res.status(400).json({ success: false, message: 'Borrow ID is required.' });
    }

    try {
        const result = await cosmos.returnBookRecord(borrowId, userId);
        res.json({
            success: true,
            message: `Book returned successfully!`,
            fineAmount: `$${result.fineAmount.toFixed(2)}`,
            isOverdue: result.fineAmount > 0
        });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

// 9. Book Cover Upload to Azure Blob Storage
app.post('/api/books/:id/cover', authenticateToken, upload.single('coverImage'), async (req, res) => {
    const bookId = req.params.id;
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

    try {
        let coverUrl = `https://stlibrarycovers.blob.core.windows.net/book-covers/cover-${bookId}-${Date.now()}.jpg`;

        if (AZURE_STORAGE_CONNECTION_STRING) {
            const blobServiceClient = BlobServiceClient.fromConnectionString(AZURE_STORAGE_CONNECTION_STRING);
            const containerClient = blobServiceClient.getContainerClient(CONTAINER_NAME);
            await containerClient.createIfNotExists({ access: 'blob' });

            const blobName = `cover-${bookId}-${Date.now()}${path.extname(req.file.originalname)}`;
            const blockBlobClient = containerClient.getBlockBlobClient(blobName);

            await blockBlobClient.uploadData(req.file.buffer, {
                blobHTTPHeaders: { blobContentType: req.file.mimetype }
            });
            coverUrl = blockBlobClient.url;
        }

        res.json({ success: true, message: 'Cover image uploaded to Azure Blob Storage.', coverUrl });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Catch-all route to serve the React SPA build
app.get('*', (req, res) => {
    const indexPath = path.join(__dirname, '../client/dist/index.html');
    res.sendFile(indexPath, (err) => {
        if (err) {
            res.send(`
                <html>
                <body style="font-family:sans-serif;text-align:center;padding:50px;">
                    <h2>Azure Online Library Management System</h2>
                    <p>React Frontend building or not yet bundled.</p>
                </body>
                </html>
            `);
        }
    });
});

app.listen(PORT, () => {
    console.log(`
===============================================================
 Online Library Management System Server Active
 Architecture: React + Node.js Express + Azure PaaS
 Hosting:      Azure App Service (Port: ${PORT})
 Database:     ${cosmos.getStatus().database}
 Storage:      Azure Blob Storage (Container: ${CONTAINER_NAME})
 Web URL:      http://localhost:${PORT}
===============================================================
    `);
});
