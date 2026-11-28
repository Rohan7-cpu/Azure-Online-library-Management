/**
 * Azure Cosmos DB Integration Module
 * SDK: @azure/cosmos (NoSQL Core API)
 */
const { CosmosClient } = require('@azure/cosmos');
const mockData = require('./mockData');

const endpoint = process.env.COSMOS_ENDPOINT || '';
const key = process.env.COSMOS_KEY || '';
const databaseId = process.env.COSMOS_DATABASE || 'library-db';

let client = null;
let database = null;
let booksContainer = null;
let usersContainer = null;
let loansContainer = null;
let isCosmosConnected = false;

async function initCosmos() {
    if (!endpoint || !key) {
        console.log('ℹ️  No COSMOS_ENDPOINT or COSMOS_KEY set. Running with Local Mock Cosmos Engine.');
        return;
    }

    try {
        client = new CosmosClient({ endpoint, key });
        const { database: db } = await client.databases.createIfNotExists({ id: databaseId, throughput: 400 });
        database = db;

        // Container 1: Books (Partition Key: /genre)
        const { container: books } = await database.containers.createIfNotExists({
            id: 'books',
            partitionKey: { paths: ['/genre'] }
        });
        booksContainer = books;

        // Container 2: Users (Partition Key: /email)
        const { container: users } = await database.containers.createIfNotExists({
            id: 'users',
            partitionKey: { paths: ['/email'] }
        });
        usersContainer = users;

        // Container 3: BorrowRecords (Partition Key: /userId)
        const { container: loans } = await database.containers.createIfNotExists({
            id: 'borrowRecords',
            partitionKey: { paths: ['/userId'] }
        });
        loansContainer = loans;

        isCosmosConnected = true;
        console.log(' Connected to Azure Cosmos DB successfully.');

        // Seed initial books if container is empty
        const { resources: existingBooks } = await booksContainer.items.readAll().fetchAll();
        if (existingBooks.length === 0) {
            console.log('🌱 Seeding initial book catalog into Cosmos DB...');
            for (const book of mockData.books) {
                await booksContainer.items.create(book);
            }
        }
    } catch (err) {
        console.log(`⚠️  Azure Cosmos DB connection failed (${err.message}). Falling back to Mock Engine.`);
        isCosmosConnected = false;
    }
}

initCosmos();

// ==========================================
// USER AUTHENTICATION & COSMOS DB METHODS
// ==========================================

async function getUserByEmail(email) {
    if (!email) return null;
    const cleanEmail = email.toLowerCase().trim();

    if (isCosmosConnected && usersContainer) {
        const { resources } = await usersContainer.items.query({
            query: 'SELECT * FROM c WHERE LOWER(c.email) = @email',
            parameters: [{ name: '@email', value: cleanEmail }]
        }).fetchAll();
        return resources[0] || null;
    }

    return mockData.users.find(u => u.email.toLowerCase() === cleanEmail) || null;
}

async function createUser({ fullName, email, passwordHash }) {
    const cleanEmail = email.toLowerCase().trim();
    const newUser = {
        id: `user-${Date.now()}`,
        fullName,
        email: cleanEmail,
        passwordHash,
        role: 'Member',
        maxBorrowLimit: 5,
        isActive: true,
        createdAt: new Date().toISOString()
    };

    if (isCosmosConnected && usersContainer) {
        const { resource } = await usersContainer.items.create(newUser);
        return resource;
    }

    mockData.users.push(newUser);
    return newUser;
}

// ==========================================
// CATALOG & BORROW METHODS
// ==========================================

async function getBooks(search, genre, availableOnly) {
    if (isCosmosConnected && booksContainer) {
        let queryText = 'SELECT * FROM c WHERE c.isActive = true';
        const parameters = [];

        if (genre) {
            queryText += ' AND c.genre = @genre';
            parameters.push({ name: '@genre', value: genre });
        }
        if (availableOnly === 'true') {
            queryText += ' AND c.availableCopies > 0';
        }
        if (search) {
            queryText += ' AND (CONTAINS(LOWER(c.title), @search) OR CONTAINS(LOWER(c.author), @search) OR c.isbn = @exactIsbn)';
            parameters.push(
                { name: '@search', value: search.toLowerCase() },
                { name: '@exactIsbn', value: search }
            );
        }

        const { resources } = await booksContainer.items.query({ query: queryText, parameters }).fetchAll();
        return resources;
    } else {
        let results = [...mockData.books];
        if (genre) {
            results = results.filter(b => b.genre.toLowerCase() === genre.toLowerCase());
        }
        if (availableOnly === 'true') {
            results = results.filter(b => b.availableCopies > 0);
        }
        if (search) {
            const s = search.toLowerCase();
            results = results.filter(b => 
                b.title.toLowerCase().includes(s) || 
                b.author.toLowerCase().includes(s) || 
                b.isbn.includes(s)
            );
        }
        return results;
    }
}

async function getBookById(id, genre) {
    if (isCosmosConnected && booksContainer && genre) {
        const { resource } = await booksContainer.item(id, genre).read();
        return resource;
    }
    return mockData.books.find(b => b.id === id);
}

async function borrowBookRecord(userId, bookId, genre) {
    if (isCosmosConnected && booksContainer && loansContainer) {
        const { resource: book } = await booksContainer.item(bookId, genre).read();
        if (!book || book.availableCopies <= 0) {
            throw new Error('Book is out of stock or unavailable.');
        }

        const { resources: activeLoans } = await loansContainer.items.query({
            query: 'SELECT * FROM c WHERE c.userId = @userId AND c.status = "Borrowed"',
            parameters: [{ name: '@userId', value: userId }]
        }).fetchAll();

        if (activeLoans.some(l => l.bookId === bookId)) {
            throw new Error('You have already borrowed this book.');
        }
        if (activeLoans.length >= 5) {
            throw new Error('Maximum borrow limit (5 books) reached.');
        }

        book.availableCopies -= 1;
        await booksContainer.item(bookId, genre).replace(book);

        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 14);

        const newLoan = {
            id: `borrow-${Date.now()}`,
            userId,
            bookId,
            bookTitle: book.title,
            genre: book.genre,
            borrowDate: new Date().toISOString(),
            dueDate: dueDate.toISOString(),
            returnDate: null,
            status: 'Borrowed',
            fineAmount: 0.00
        };

        const { resource: createdLoan } = await loansContainer.items.create(newLoan);
        return { loan: createdLoan, remainingCopies: book.availableCopies };
    } else {
        const book = mockData.books.find(b => b.id === bookId);
        if (!book || book.availableCopies <= 0) {
            throw new Error('Book is out of stock.');
        }
        const activeLoans = mockData.borrowRecords.filter(r => r.userId === userId && r.status === 'Borrowed');
        if (activeLoans.some(r => r.bookId === bookId)) {
            throw new Error('You have already borrowed this book.');
        }
        if (activeLoans.length >= 5) {
            throw new Error('Borrow limit reached (5 books max).');
        }

        book.availableCopies -= 1;
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 14);

        const newLoan = {
            id: `borrow-${Date.now()}`,
            userId,
            bookId,
            bookTitle: book.title,
            genre: book.genre,
            borrowDate: new Date().toISOString(),
            dueDate: dueDate.toISOString(),
            returnDate: null,
            status: 'Borrowed',
            fineAmount: 0.00
        };
        mockData.borrowRecords.push(newLoan);
        return { loan: newLoan, remainingCopies: book.availableCopies };
    }
}

async function returnBookRecord(borrowId, userId) {
    if (isCosmosConnected && loansContainer && booksContainer) {
        const { resource: loan } = await loansContainer.item(borrowId, userId).read();
        if (!loan || loan.status === 'Returned') {
            throw new Error('Borrow record not found or already returned.');
        }

        const now = new Date();
        const dueDate = new Date(loan.dueDate);
        let fineAmount = 0.00;
        if (now > dueDate) {
            const overdueDays = Math.ceil((now - dueDate) / (1000 * 60 * 60 * 24));
            fineAmount = overdueDays * 1.00;
        }

        loan.returnDate = now.toISOString();
        loan.status = 'Returned';
        loan.fineAmount = fineAmount;
        await loansContainer.item(borrowId, userId).replace(loan);

        const { resource: book } = await booksContainer.item(loan.bookId, loan.genre).read();
        if (book) {
            book.availableCopies += 1;
            await booksContainer.item(loan.bookId, loan.genre).replace(book);
        }

        return { loan, fineAmount };
    } else {
        const loan = mockData.borrowRecords.find(r => r.id === borrowId);
        if (!loan || loan.status === 'Returned') {
            throw new Error('Borrow record not found or already returned.');
        }

        const now = new Date();
        const dueDate = new Date(loan.dueDate);
        let fineAmount = 0.00;
        if (now > dueDate) {
            const overdueDays = Math.ceil((now - dueDate) / (1000 * 60 * 60 * 24));
            fineAmount = overdueDays * 1.00;
        }

        loan.returnDate = now.toISOString();
        loan.status = 'Returned';
        loan.fineAmount = fineAmount;

        const book = mockData.books.find(b => b.id === loan.bookId);
        if (book) {
            book.availableCopies += 1;
        }

        return { loan, fineAmount };
    }
}

async function getActiveLoans(userId) {
    if (isCosmosConnected && loansContainer) {
        const { resources } = await loansContainer.items.query({
            query: 'SELECT * FROM c WHERE c.userId = @userId AND c.status = "Borrowed"',
            parameters: [{ name: '@userId', value: userId }]
        }).fetchAll();
        return resources;
    }
    return mockData.borrowRecords.filter(r => r.userId === userId && r.status === 'Borrowed');
}

function getStatus() {
    return {
        isCosmosConnected,
        database: isCosmosConnected ? 'Azure Cosmos DB (Live)' : 'Local Mock Cosmos Store (Active)',
        endpoint: endpoint ? endpoint.replace(/(https?:\/\/)([^.]+)(.*)/, '$1***$3') : 'Not Configured'
    };
}

module.exports = {
    getUserByEmail,
    createUser,
    getBooks,
    getBookById,
    borrowBookRecord,
    returnBookRecord,
    getActiveLoans,
    getStatus
};
