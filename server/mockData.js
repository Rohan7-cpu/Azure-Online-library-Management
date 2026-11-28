/**
 * Initial Catalog Dataset for Azure Cosmos DB (No dummy loans or dummy sessions)
 */
module.exports = {
    books: [
        {
            id: 'book-1',
            isbn: '978-0132350884',
            title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
            author: 'Robert C. Martin',
            publisher: 'Prentice Hall',
            publicationYear: 2008,
            genre: 'Computer Science',
            coverImageURL: 'https://images.unsplash.com/photo-1532012164546-f432f2e3777f?w=500&q=80',
            totalCopies: 5,
            availableCopies: 5,
            shelfLocation: 'A1-04',
            isActive: true
        },
        {
            id: 'book-2',
            isbn: '978-0134685991',
            title: 'Effective Java (3rd Edition)',
            author: 'Joshua Bloch',
            publisher: 'Addison-Wesley',
            publicationYear: 2018,
            genre: 'Computer Science',
            coverImageURL: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&q=80',
            totalCopies: 4,
            availableCopies: 4,
            shelfLocation: 'A2-12',
            isActive: true
        },
        {
            id: 'book-3',
            isbn: '978-0596517748',
            title: 'JavaScript: The Good Parts',
            author: 'Douglas Crockford',
            publisher: 'O’Reilly Media',
            publicationYear: 2008,
            genre: 'Computer Science',
            coverImageURL: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=500&q=80',
            totalCopies: 3,
            availableCopies: 3,
            shelfLocation: 'B1-02',
            isActive: true
        },
        {
            id: 'book-4',
            isbn: '978-0062316097',
            title: 'Sapiens: A Brief History of Humankind',
            author: 'Yuval Noah Harari',
            publisher: 'Harper',
            publicationYear: 2015,
            genre: 'History',
            coverImageURL: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=500&q=80',
            totalCopies: 6,
            availableCopies: 6,
            shelfLocation: 'C3-08',
            isActive: true
        },
        {
            id: 'book-5',
            isbn: '978-0143127741',
            title: 'The Design of Everyday Things',
            author: 'Don Norman',
            publisher: 'Basic Books',
            publicationYear: 2013,
            genre: 'Philosophy',
            coverImageURL: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=500&q=80',
            totalCopies: 3,
            availableCopies: 3,
            shelfLocation: 'D1-15',
            isActive: true
        },
        {
            id: 'book-6',
            isbn: '978-0393609394',
            title: 'Astrophysics for People in a Hurry',
            author: 'Neil deGrasse Tyson',
            publisher: 'W. W. Norton',
            publicationYear: 2017,
            genre: 'Science',
            coverImageURL: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=500&q=80',
            totalCopies: 4,
            availableCopies: 4,
            shelfLocation: 'S2-05',
            isActive: true
        }
    ],
    // Clean initial state - all registered users will be saved here in mock mode, or directly in Cosmos DB 'users' container!
    users: [],
    // Clean initial state - all user loans will be saved here in mock mode, or directly in Cosmos DB 'borrowRecords' container!
    borrowRecords: []
};
