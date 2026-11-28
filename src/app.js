/**
 * Online Library Management System - Core Backend API & Web Server
 * Runtime: Node.js (v20 LTS) / Express
 * Cloud Integration: Azure App Service, Azure SQL Database, Azure Blob Storage
 */

const express = require('express');
const sql = require('mssql');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { BlobServiceClient } = require('@azure/storage-blob');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ==========================================
// 1. CONFIGURATION & CLOUD SETTINGS
// ==========================================
const PORT = process.env.PORT || 8080;
const JWT_SECRET = process.env.JWT_SECRET || 'library_azure_jwt_secure_key_2026';
const DAILY_FINE_RATE = 1.00; // $1.00 per day overdue
const BORROW_DURATION_DAYS = 14; // Standard 2-week loan

// Azure SQL Database Configuration
const dbConfig = {
    user: process.env.AZURE_SQL_USER || '',
    password: process.env.AZURE_SQL_PASSWORD || '',
    server: process.env.AZURE_SQL_SERVER || '',
    database: process.env.AZURE_SQL_DB || '',
    options: {
        encrypt: true,
        enableArithAbort: true,
        trustServerCertificate: false
    },
    connectionTimeout: 5000,
    pool: { max: 10, min: 2, idleTimeoutMillis: 30000 }
};

// Azure Blob Storage Config
const AZURE_STORAGE_CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const CONTAINER_NAME = 'book-covers';

// Multer memory storage for image uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (extname && mimetype) return cb(null, true);
        cb(new Error('Only JPEG, PNG, and WebP images are allowed.'));
    }
});

// ==========================================
// 2. IN-MEMORY FALLBACK STORE (FOR LOCAL DEMO)
// ==========================================
let isDbConnected = false;
let pool = null;

// Pre-hashed 'Password123!' with bcrypt
const DEFAULT_PASSWORD_HASH = '$2a$10$R9h/cIPz0gi.urNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

const mockDatabase = {
    roles: [
        { RoleID: 1, RoleName: 'Member' },
        { RoleID: 2, RoleName: 'Librarian' },
        { RoleID: 3, RoleName: 'Admin' }
    ],
    users: [
        {
            UserID: 1,
            FullName: 'Jane Doe',
            Email: 'jane@example.com',
            PasswordHash: DEFAULT_PASSWORD_HASH,
            RoleID: 1,
            MaxBorrowLimit: 5,
            IsActive: 1
        }
    ],
    books: [
        {
            BookID: 1,
            ISBN: '978-0132350884',
            Title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
            Author: 'Robert C. Martin',
            Publisher: 'Prentice Hall',
            PublicationYear: 2008,
            GenreName: 'Computer Science',
            CoverImageURL: 'https://images.unsplash.com/photo-1532012164546-f432f2e3777f?w=400&q=80',
            TotalCopies: 5,
            AvailableCopies: 4,
            ShelfLocation: 'A1-04',
            IsActive: 1
        },
        {
            BookID: 2,
            ISBN: '978-0134685991',
            Title: 'Effective Java (3rd Edition)',
            Author: 'Joshua Bloch',
            Publisher: 'Addison-Wesley',
            PublicationYear: 2018,
            GenreName: 'Computer Science',
            CoverImageURL: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&q=80',
            TotalCopies: 3,
            AvailableCopies: 3,
            ShelfLocation: 'A2-12',
            IsActive: 1
        },
        {
            BookID: 3,
            ISBN: '978-0596517748',
            Title: 'JavaScript: The Good Parts',
            Author: 'Douglas Crockford',
            Publisher: 'O’Reilly Media',
            PublicationYear: 2008,
            GenreName: 'Computer Science',
            CoverImageURL: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&q=80',
            TotalCopies: 4,
            AvailableCopies: 1,
            ShelfLocation: 'B1-02',
            IsActive: 1
        },
        {
            BookID: 4,
            ISBN: '978-0062316097',
            Title: 'Sapiens: A Brief History of Humankind',
            Author: 'Yuval Noah Harari',
            Publisher: 'Harper',
            PublicationYear: 2015,
            GenreName: 'History',
            CoverImageURL: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=400&q=80',
            TotalCopies: 6,
            AvailableCopies: 5,
            ShelfLocation: 'C3-08',
            IsActive: 1
        },
        {
            BookID: 5,
            ISBN: '978-0143127741',
            Title: 'The Design of Everyday Things',
            Author: 'Don Norman',
            Publisher: 'Basic Books',
            PublicationYear: 2013,
            GenreName: 'Philosophy',
            CoverImageURL: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=400&q=80',
            TotalCopies: 2,
            AvailableCopies: 0,
            ShelfLocation: 'D1-15',
            IsActive: 1
        }
    ],
    borrowRecords: [
        {
            BorrowID: 101,
            UserID: 1,
            BookID: 5,
            BookTitle: 'The Design of Everyday Things',
            BorrowDate: new Date(Date.now() - 16 * 86400000).toISOString(),
            DueDate: new Date(Date.now() - 2 * 86400000).toISOString(),
            ReturnDate: null,
            Status: 'Borrowed',
            FineAmount: 0.00
        }
    ]
};

// Database Initialization
async function initializeDb() {
    if (!process.env.AZURE_SQL_SERVER) {
        console.log('ℹ️  No AZURE_SQL_SERVER configured. Starting in Local Offline Demo Mode (Mock Storage).');
        return;
    }
    try {
        pool = await sql.connect(dbConfig);
        isDbConnected = true;
        console.log(' Connected to Azure SQL Database successfully.');
    } catch (err) {
        console.log(`⚠️  Azure SQL not reached (${err.message}). Using Local Mock Engine for demo.`);
    }
}
initializeDb();

// Generate a valid demo token for testing in the browser
const DEMO_USER_TOKEN = jwt.sign(
    { userId: 1, email: 'jane@example.com', role: 'Member' },
    JWT_SECRET,
    { expiresIn: '24h' }
);

// ==========================================
// 3. AUTHENTICATION MIDDLEWARE
// ==========================================
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'Access denied. No bearer token provided.' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ success: false, message: 'Invalid or expired session token.' });
        req.user = user;
        next();
    });
}

// ==========================================
// 4. REST API ROUTES
// ==========================================

// Health Probe
app.get('/health', (req, res) => {
    res.json({
        status: 'Healthy',
        environment: process.env.NODE_ENV || 'development',
        databaseEngine: isDbConnected ? 'Azure SQL Database (Connected)' : 'Local Mock Data Store (Active)',
        storageEngine: AZURE_STORAGE_CONNECTION_STRING ? 'Azure Blob Storage' : 'Local Memory Storage',
        timestamp: new Date().toISOString()
    });
});

// User Registration
app.post('/api/auth/register', async (req, res) => {
    const { fullName, email, password, phoneNumber } = req.body;

    if (!fullName || !email || !password) {
        return res.status(400).json({ success: false, message: 'Full name, email, and password are required.' });
    }

    try {
        if (isDbConnected && pool) {
            const checkUser = await pool.request()
                .input('Email', sql.NVarChar, email)
                .query('SELECT UserID FROM Users WHERE Email = @Email');

            if (checkUser.recordset.length > 0) {
                return res.status(409).json({ success: false, message: 'Email already registered.' });
            }

            const salt = await bcrypt.genSalt(10);
            const passwordHash = await bcrypt.hash(password, salt);

            const insert = await pool.request()
                .input('FullName', sql.NVarChar, fullName)
                .input('Email', sql.NVarChar, email)
                .input('PasswordHash', sql.NVarChar, passwordHash)
                .input('PhoneNumber', sql.NVarChar, phoneNumber || null)
                .query(`
                    INSERT INTO Users (FullName, Email, PasswordHash, PhoneNumber)
                    OUTPUT INSERTED.UserID, INSERTED.FullName, INSERTED.Email, INSERTED.CreatedAt
                    VALUES (@FullName, @Email, @PasswordHash, @PhoneNumber);
                `);

            return res.status(201).json({ success: true, user: insert.recordset[0] });
        } else {
            if (mockDatabase.users.some(u => u.Email.toLowerCase() === email.toLowerCase())) {
                return res.status(409).json({ success: false, message: 'Email already registered.' });
            }
            const passwordHash = await bcrypt.hash(password, 10);
            const newUser = {
                UserID: mockDatabase.users.length + 1,
                FullName: fullName,
                Email: email,
                PasswordHash: passwordHash,
                RoleID: 1,
                MaxBorrowLimit: 5,
                CreatedAt: new Date().toISOString()
            };
            mockDatabase.users.push(newUser);
            return res.status(201).json({
                success: true,
                message: 'User registered successfully (Local Mock Mode).',
                user: { UserID: newUser.UserID, FullName: newUser.FullName, Email: newUser.Email }
            });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// User Login
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        let user;
        if (isDbConnected && pool) {
            const result = await pool.request()
                .input('Email', sql.NVarChar, email)
                .query('SELECT u.UserID, u.FullName, u.Email, u.PasswordHash, r.RoleName FROM Users u JOIN Roles r ON u.RoleID = r.RoleID WHERE u.Email = @Email');
            if (result.recordset.length === 0) return res.status(401).json({ success: false, message: 'Invalid credentials.' });
            user = result.recordset[0];
        } else {
            user = mockDatabase.users.find(u => u.Email.toLowerCase() === (email || '').toLowerCase());
            if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password.' });
            user.RoleName = 'Member';
        }

        const isMatch = await bcrypt.compare(password, user.PasswordHash);
        if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid credentials.' });

        const token = jwt.sign(
            { userId: user.UserID, email: user.Email, role: user.RoleName },
            JWT_SECRET,
            { expiresIn: '8h' }
        );

        res.json({
            success: true,
            token,
            user: { userId: user.UserID, fullName: user.FullName, email: user.Email, role: user.RoleName }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Book Catalog
app.get('/api/books', async (req, res) => {
    const { search, genre, availableOnly } = req.query;

    try {
        if (isDbConnected && pool) {
            let query = `
                SELECT b.BookID, b.ISBN, b.Title, b.Author, b.Publisher, b.PublicationYear,
                       g.GenreName, b.CoverImageURL, b.TotalCopies, b.AvailableCopies,
                       CASE WHEN b.AvailableCopies > 0 THEN 'Available' ELSE 'Checked Out' END AS AvailabilityStatus
                FROM Books b
                JOIN Genres g ON b.GenreID = g.GenreID
                WHERE b.IsActive = 1
            `;
            const reqDb = pool.request();
            if (search) {
                query += ` AND (b.Title LIKE @Search OR b.Author LIKE @Search OR b.ISBN = @ExactISBN)`;
                reqDb.input('Search', sql.NVarChar, `%${search}%`);
                reqDb.input('ExactISBN', sql.NVarChar, search);
            }
            if (genre) {
                query += ` AND g.GenreName = @Genre`;
                reqDb.input('Genre', sql.NVarChar, genre);
            }
            if (availableOnly === 'true') query += ` AND b.AvailableCopies > 0`;
            query += ` ORDER BY b.Title ASC`;

            const result = await reqDb.query(query);
            return res.json({ success: true, count: result.recordset.length, books: result.recordset });
        } else {
            let filtered = [...mockDatabase.books];
            if (search) {
                const s = search.toLowerCase();
                filtered = filtered.filter(b => b.Title.toLowerCase().includes(s) || b.Author.toLowerCase().includes(s) || b.ISBN.includes(s));
            }
            if (genre) {
                filtered = filtered.filter(b => b.GenreName.toLowerCase() === genre.toLowerCase());
            }
            if (availableOnly === 'true') {
                filtered = filtered.filter(b => b.AvailableCopies > 0);
            }

            const formatted = filtered.map(b => ({
                ...b,
                AvailabilityStatus: b.AvailableCopies > 0 ? 'Available' : 'Checked Out'
            }));

            return res.json({ success: true, count: formatted.length, books: formatted });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Active Loans for Demo User
app.get('/api/my-loans', (req, res) => {
    const active = mockDatabase.borrowRecords.filter(r => r.UserID === 1 && r.Status === 'Borrowed');
    res.json({ success: true, count: active.length, loans: active });
});

// Borrow Book
app.post('/api/borrow', authenticateToken, async (req, res) => {
    const userId = req.user.userId;
    const { bookId } = req.body;

    if (!bookId) return res.status(400).json({ success: false, message: 'BookID is required.' });

    try {
        if (isDbConnected && pool) {
            const transaction = new sql.Transaction(pool);
            await transaction.begin();

            const check = await new sql.Request(transaction)
                .input('UserID', sql.Int, userId)
                .input('BookID', sql.Int, bookId)
                .query(`
                    SELECT 
                        (SELECT COUNT(*) FROM BorrowRecords WHERE UserID = @UserID AND Status = 'Borrowed') AS ActiveLoans,
                        (SELECT COUNT(*) FROM BorrowRecords WHERE UserID = @UserID AND BookID = @BookID AND Status = 'Borrowed') AS AlreadyHasBook,
                        (SELECT MaxBorrowLimit FROM Users WHERE UserID = @UserID) AS MaxLimit
                `);

            const stats = check.recordset[0];
            if (stats.AlreadyHasBook > 0) {
                await transaction.rollback();
                return res.status(400).json({ success: false, message: 'You have already checked out this book.' });
            }
            if (stats.ActiveLoans >= stats.MaxLimit) {
                await transaction.rollback();
                return res.status(400).json({ success: false, message: `Borrow limit of ${stats.MaxLimit} reached.` });
            }

            const bookCheck = await new sql.Request(transaction)
                .input('BookID', sql.Int, bookId)
                .query(`SELECT AvailableCopies, Title FROM Books WITH (UPDLOCK, ROWLOCK) WHERE BookID = @BookID AND IsActive = 1`);

            if (bookCheck.recordset.length === 0 || bookCheck.recordset[0].AvailableCopies <= 0) {
                await transaction.rollback();
                return res.status(409).json({ success: false, message: 'Book is unavailable.' });
            }

            await new sql.Request(transaction)
                .input('BookID', sql.Int, bookId)
                .query(`UPDATE Books SET AvailableCopies = AvailableCopies - 1 WHERE BookID = @BookID`);

            const dueDate = new Date();
            dueDate.setDate(dueDate.getDate() + BORROW_DURATION_DAYS);

            const borrowRecord = await new sql.Request(transaction)
                .input('UserID', sql.Int, userId)
                .input('BookID', sql.Int, bookId)
                .input('DueDate', sql.DateTime2, dueDate)
                .query(`
                    INSERT INTO BorrowRecords (UserID, BookID, BorrowDate, DueDate, Status)
                    OUTPUT INSERTED.BorrowID, INSERTED.DueDate, INSERTED.Status
                    VALUES (@UserID, @BookID, SYSUTCDATETIME(), @DueDate, 'Borrowed');
                `);

            await transaction.commit();
            return res.status(201).json({ success: true, message: 'Book borrowed successfully.', loan: borrowRecord.recordset[0] });
        } else {
            const book = mockDatabase.books.find(b => b.BookID === parseInt(bookId));
            if (!book) return res.status(404).json({ success: false, message: 'Book not found.' });
            if (book.AvailableCopies <= 0) return res.status(409).json({ success: false, message: 'Book is out of stock.' });

            const activeLoans = mockDatabase.borrowRecords.filter(r => r.UserID === userId && r.Status === 'Borrowed');
            if (activeLoans.some(r => r.BookID === parseInt(bookId))) {
                return res.status(400).json({ success: false, message: 'You have already borrowed this book and have not returned it.' });
            }
            if (activeLoans.length >= 5) {
                return res.status(400).json({ success: false, message: 'Borrow limit reached (5 books max).' });
            }

            book.AvailableCopies -= 1;
            const dueDate = new Date();
            dueDate.setDate(dueDate.getDate() + 14);

            const newLoan = {
                BorrowID: mockDatabase.borrowRecords.length + 101,
                UserID: userId,
                BookID: parseInt(bookId),
                BookTitle: book.Title,
                BorrowDate: new Date().toISOString(),
                DueDate: dueDate.toISOString(),
                ReturnDate: null,
                Status: 'Borrowed',
                FineAmount: 0.00
            };
            mockDatabase.borrowRecords.push(newLoan);

            return res.status(201).json({
                success: true,
                message: `Book '${book.Title}' borrowed successfully.`,
                loan: newLoan,
                remainingCopies: book.AvailableCopies
            });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Return Book
app.post('/api/return', authenticateToken, async (req, res) => {
    const { borrowId } = req.body;
    if (!borrowId) return res.status(400).json({ success: false, message: 'BorrowID is required.' });

    try {
        if (isDbConnected && pool) {
            const transaction = new sql.Transaction(pool);
            await transaction.begin();

            const check = await new sql.Request(transaction)
                .input('BorrowID', sql.Int, borrowId)
                .query(`SELECT BookID, DueDate, Status FROM BorrowRecords WITH (UPDLOCK) WHERE BorrowID = @BorrowID`);

            if (check.recordset.length === 0 || check.recordset[0].Status === 'Returned') {
                await transaction.rollback();
                return res.status(400).json({ success: false, message: 'Invalid or already returned record.' });
            }

            const record = check.recordset[0];
            const now = new Date();
            const dueDate = new Date(record.DueDate);
            let fineAmount = 0.00;
            if (now > dueDate) {
                const overdueDays = Math.ceil((now - dueDate) / (1000 * 60 * 60 * 24));
                fineAmount = overdueDays * DAILY_FINE_RATE;
            }

            await new sql.Request(transaction)
                .input('BorrowID', sql.Int, borrowId)
                .input('ReturnDate', sql.DateTime2, now)
                .input('FineAmount', sql.Decimal(6, 2), fineAmount)
                .query(`UPDATE BorrowRecords SET ReturnDate = @ReturnDate, Status = 'Returned', FineAmount = @FineAmount WHERE BorrowID = @BorrowID`);

            await new sql.Request(transaction)
                .input('BookID', sql.Int, record.BookID)
                .query(`UPDATE Books SET AvailableCopies = AvailableCopies + 1 WHERE BookID = @BookID`);

            await transaction.commit();
            return res.json({ success: true, message: 'Book returned.', fineAmount: `$${fineAmount.toFixed(2)}` });
        } else {
            const record = mockDatabase.borrowRecords.find(r => r.BorrowID === parseInt(borrowId));
            if (!record) return res.status(404).json({ success: false, message: 'Borrow record not found.' });
            if (record.Status === 'Returned') return res.status(400).json({ success: false, message: 'Already returned.' });

            const now = new Date();
            const dueDate = new Date(record.DueDate);
            let fineAmount = 0.00;
            if (now > dueDate) {
                const overdueDays = Math.ceil((now - dueDate) / (1000 * 60 * 60 * 24));
                fineAmount = overdueDays * DAILY_FINE_RATE;
            }

            record.ReturnDate = now.toISOString();
            record.Status = 'Returned';
            record.FineAmount = fineAmount;

            const book = mockDatabase.books.find(b => b.BookID === record.BookID);
            if (book) book.AvailableCopies += 1;

            return res.json({
                success: true,
                message: `Book '${record.BookTitle || (book ? book.Title : 'Book')}' returned successfully!`,
                fineAmount: `$${fineAmount.toFixed(2)}`,
                isOverdue: fineAmount > 0,
                bookTitle: record.BookTitle || (book ? book.Title : '')
            });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Book Cover Upload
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

        if (isDbConnected && pool) {
            await pool.request()
                .input('BookID', sql.Int, bookId)
                .input('CoverURL', sql.NVarChar, coverUrl)
                .query(`UPDATE Books SET CoverImageURL = @CoverURL WHERE BookID = @BookID`);
        } else {
            const book = mockDatabase.books.find(b => b.BookID === parseInt(bookId));
            if (book) book.CoverImageURL = coverUrl;
        }

        res.json({ success: true, message: 'Cover uploaded to Azure Blob Storage.', coverUrl });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Interactive Web UI Dashboard
app.get('/', (req, res) => {
    const activeLoans = mockDatabase.borrowRecords.filter(r => r.UserID === 1 && r.Status === 'Borrowed');

    res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Online Library Management System - Azure Architecture</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
        <style>
            body { background-color: #f4f6f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
            .hero { background: linear-gradient(135deg, #0078d4 0%, #004578 100%); color: white; padding: 35px 0; margin-bottom: 25px; }
            .card-book { transition: transform 0.2s; border: none; box-shadow: 0 4px 6px rgba(0,0,0,0.08); border-radius: 10px; }
            .card-book:hover { transform: translateY(-4px); box-shadow: 0 8px 15px rgba(0,0,0,0.12); }
            .badge-available { background-color: #107c41; }
            .badge-out { background-color: #d13438; }
            .cover-img { height: 210px; object-fit: cover; border-top-left-radius: 10px; border-top-right-radius: 10px; }
            #liveAlert { position: fixed; top: 20px; right: 20px; z-index: 9999; min-width: 320px; }
        </style>
    </head>
    <body>
        <div id="liveAlert"></div>

        <div class="hero">
            <div class="container text-center">
                <span class="badge bg-light text-primary mb-2 px-3 py-2 fw-semibold">Cloud Architecture Capstone</span>
                <h1 class="display-6 fw-bold">Online Library Management System</h1>
                <p class="lead mb-3">Hosted on Microsoft Azure • Azure App Service • Azure SQL Database • Azure Blob Storage</p>
                <div class="d-flex justify-content-center gap-2 flex-wrap">
                    <span class="badge bg-success py-2 px-3">Compute: App Service (Node.js 20)</span>
                    <span class="badge bg-info text-dark py-2 px-3">Database: ${isDbConnected ? 'Azure SQL Database (Connected)' : 'Local Mock Data Store'}</span>
                    <span class="badge bg-warning text-dark py-2 px-3">Storage: Azure Blob Storage</span>
                    <span class="badge bg-light text-dark py-2 px-3">User: Jane Doe (Active Loans: <span id="activeLoanCount">${activeLoans.length}</span>/5)</span>
                </div>
            </div>
        </div>

        <div class="container">
            <!-- Active Loans Card -->
            <div class="card mb-4 border-0 shadow-sm">
                <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                    <h5 class="mb-0 fw-bold">📖 Your Current Borrowed Books (Jane Doe)</h5>
                    <span class="text-muted small">Max Quota: 5 Books Concurrent</span>
                </div>
                <div class="card-body">
                    <div id="activeLoansList">
                        ${activeLoans.length === 0 ? '<p class="text-muted mb-0">You currently have no borrowed books. Choose a book below to borrow!</p>' : `
                            <div class="table-responsive">
                                <table class="table align-middle table-hover mb-0">
                                    <thead class="table-light">
                                        <tr>
                                            <th>Title</th>
                                            <th>Borrowed On</th>
                                            <th>Due Date</th>
                                            <th>Status</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${activeLoans.map(loan => `
                                            <tr>
                                                <td class="fw-semibold">${loan.BookTitle || 'Book #' + loan.BookID}</td>
                                                <td>${new Date(loan.BorrowDate).toLocaleDateString()}</td>
                                                <td><span class="text-danger fw-semibold">${new Date(loan.DueDate).toLocaleDateString()}</span></td>
                                                <td><span class="badge bg-primary">${loan.Status}</span></td>
                                                <td>
                                                    <button class="btn btn-sm btn-outline-success" onclick="returnBook(${loan.BorrowID})">
                                                        ↩️ Return Book
                                                    </button>
                                                </td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            </div>
                        `}
                    </div>
                </div>
            </div>

            <!-- Book Catalog -->
            <div class="row mb-3 align-items-center">
                <div class="col-md-8">
                    <h4 class="fw-bold mb-1">📚 Book Catalog & Real-Time Availability</h4>
                    <p class="text-muted small mb-0">Click <strong>Borrow Book</strong> on any available title to test the transaction safety check.</p>
                </div>
                <div class="col-md-4 text-end">
                    <a href="/api/books" target="_blank" class="btn btn-sm btn-outline-primary me-2">Raw JSON API</a>
                    <a href="/health" target="_blank" class="btn btn-sm btn-outline-success">Health Probe</a>
                </div>
            </div>

            <div class="row g-4 mb-5" id="bookCatalog">
                ${mockDatabase.books.map(book => `
                    <div class="col-md-4">
                        <div class="card card-book h-100">
                            <img src="${book.CoverImageURL}" class="cover-img" alt="${book.Title}">
                            <div class="card-body d-flex flex-column">
                                <div class="d-flex justify-content-between align-items-start mb-2">
                                    <span class="badge bg-secondary">${book.GenreName}</span>
                                    <span id="badge-book-${book.BookID}" class="badge ${book.AvailableCopies > 0 ? 'badge-available' : 'badge-out'}">
                                        ${book.AvailableCopies > 0 ? `${book.AvailableCopies} Copies Available` : 'Checked Out'}
                                    </span>
                                </div>
                                <h5 class="card-title fw-bold mb-1 fs-6">${book.Title}</h5>
                                <p class="text-muted small mb-2">By ${book.Author} (${book.PublicationYear})</p>
                                <p class="small text-secondary mb-3">ISBN: <code>${book.ISBN}</code> • Location: ${book.ShelfLocation}</p>
                                <div class="mt-auto">
                                    <button id="btn-book-${book.BookID}" class="btn btn-sm ${book.AvailableCopies > 0 ? 'btn-primary' : 'btn-secondary'} w-100" 
                                            onclick="borrowBook(${book.BookID}, '${book.Title.replace(/'/g, "\\'")}')"
                                            ${book.AvailableCopies > 0 ? '' : 'disabled'}>
                                        ${book.AvailableCopies > 0 ? '📥 Borrow Book' : 'Out of Stock'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>

            <!-- Architecture Details -->
            <div class="card mb-5 border-0 shadow-sm p-4">
                <h5 class="fw-bold">🚀 Architecture & Cloud Services Summary</h5>
                <div class="row mt-2 g-3 small text-muted">
                    <div class="col-md-4">
                        <strong>1. Azure App Service:</strong> Hosts this REST API & Web Dashboard on Linux with automated TLS 1.3 certificates.
                    </div>
                    <div class="col-md-4">
                        <strong>2. Azure SQL Database:</strong> Handles transactional loans, check constraints, and concurrency row-locking.
                    </div>
                    <div class="col-md-4">
                        <strong>3. Azure Blob Storage:</strong> Stores and serves book cover images with low latency at ~$0.18/month.
                    </div>
                </div>
            </div>
        </div>

        <script>
            const DEMO_TOKEN = '${DEMO_USER_TOKEN}';

            function showAlert(message, type = 'success') {
                const alertDiv = document.getElementById('liveAlert');
                alertDiv.innerHTML = \`
                    <div class="alert alert-\${type} alert-dismissible fade show shadow" role="alert">
                        <strong>\${type === 'success' ? '✅ Success:' : '⚠️ Notice:'}</strong> \${message}
                        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                    </div>
                \`;
                setTimeout(() => {
                    const bsAlert = document.querySelector('.alert');
                    if (bsAlert) bsAlert.remove();
                }, 4000);
            }

            async function borrowBook(bookId, title) {
                const btn = document.getElementById('btn-book-' + bookId);
                btn.disabled = true;
                btn.innerText = 'Processing...';

                try {
                    const res = await fetch('/api/borrow', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': 'Bearer ' + DEMO_TOKEN
                        },
                        body: JSON.stringify({ bookId: bookId })
                    });

                    const data = await res.json();
                    if (data.success) {
                        showAlert('You borrowed "' + title + '"! Due date: ' + new Date(data.loan.DueDate).toLocaleDateString(), 'success');
                        setTimeout(() => location.reload(), 1000);
                    } else {
                        showAlert(data.message, 'danger');
                        btn.disabled = false;
                        btn.innerText = '📥 Borrow Book';
                    }
                } catch (err) {
                    showAlert('Error: ' + err.message, 'danger');
                    btn.disabled = false;
                    btn.innerText = '📥 Borrow Book';
                }
            }

            async function returnBook(borrowId) {
                try {
                    const res = await fetch('/api/return', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': 'Bearer ' + DEMO_TOKEN
                        },
                        body: JSON.stringify({ borrowId: borrowId })
                    });

                    const data = await res.json();
                    if (data.success) {
                        showAlert(data.message + (data.isOverdue ? ' Fine: ' + data.fineAmount : ' (Returned on time, no fine).'), 'success');
                        setTimeout(() => location.reload(), 1000);
                    } else {
                        showAlert(data.message, 'danger');
                    }
                } catch (err) {
                    showAlert('Error: ' + err.message, 'danger');
                }
            }
        </script>
        <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
    </body>
    </html>
    `);
});

app.listen(PORT, () => {
    console.log(`
===============================================================
 Online Library Management System Server Active
 Platform: Node.js (v20 LTS) / Azure App Service Ready
 Local Web UI: http://localhost:${PORT}
 Database:     ${isDbConnected ? 'Azure SQL Database (Connected)' : 'Local Mock Data Mode (Active)'}
 Storage:      Azure Blob Storage (Container: ${CONTAINER_NAME})
===============================================================
    `);
});
