-- ============================================================================
-- Online Library Management System - Database Schema (Azure SQL Database)
-- Dialect: T-SQL / Azure SQL Database
-- ============================================================================

-- 1. Create Roles Table
CREATE TABLE Roles (
    RoleID INT IDENTITY(1,1) PRIMARY KEY,
    RoleName NVARCHAR(50) NOT NULL UNIQUE,
    Description NVARCHAR(255)
);

-- Seed Default Roles
INSERT INTO Roles (RoleName, Description) VALUES 
('Member', 'Standard library patron with browsing and borrowing privileges'),
('Librarian', 'Staff member managing inventory, checkouts, and returns'),
('Admin', 'System administrator managing users, configurations, and audits');

-- 2. Create Users Table
CREATE TABLE Users (
    UserID INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(150) NOT NULL,
    Email NVARCHAR(255) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,
    PhoneNumber NVARCHAR(20),
    RoleID INT NOT NULL DEFAULT 1,
    MaxBorrowLimit INT NOT NULL DEFAULT 5,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Users_Roles FOREIGN KEY (RoleID) REFERENCES Roles(RoleID)
);

-- 3. Create Genres Table
CREATE TABLE Genres (
    GenreID INT IDENTITY(1,1) PRIMARY KEY,
    GenreName NVARCHAR(100) NOT NULL UNIQUE,
    Description NVARCHAR(255)
);

-- Seed Genres
INSERT INTO Genres (GenreName, Description) VALUES
('Computer Science', 'Technical computing, software engineering, and cloud architecture'),
('Fiction', 'Novels, drama, and narrative fiction'),
('Science & Nature', 'Physics, chemistry, biology, and astronomy'),
('History', 'World history, biographies, and historical events'),
('Philosophy', 'Logic, ethics, epistemology, and philosophical essays');

-- 4. Create Books Table
CREATE TABLE Books (
    BookID INT IDENTITY(1,1) PRIMARY KEY,
    ISBN NVARCHAR(20) NOT NULL UNIQUE,
    Title NVARCHAR(255) NOT NULL,
    Author NVARCHAR(200) NOT NULL,
    Publisher NVARCHAR(150),
    PublicationYear INT,
    GenreID INT NOT NULL,
    CoverImageURL NVARCHAR(500) NULL, -- Points to Azure Blob Storage Container URL
    TotalCopies INT NOT NULL DEFAULT 1,
    AvailableCopies INT NOT NULL DEFAULT 1,
    ShelfLocation NVARCHAR(50),
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Books_Genres FOREIGN KEY (GenreID) REFERENCES Genres(GenreID),
    CONSTRAINT CK_AvailableCopies CHECK (AvailableCopies >= 0 AND AvailableCopies <= TotalCopies)
);

-- 5. Create BorrowRecords Table
CREATE TABLE BorrowRecords (
    BorrowID INT IDENTITY(1,1) PRIMARY KEY,
    UserID INT NOT NULL,
    BookID INT NOT NULL,
    BorrowDate DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    DueDate DATETIME2 NOT NULL,
    ReturnDate DATETIME2 NULL,
    Status NVARCHAR(30) NOT NULL DEFAULT 'Borrowed', -- 'Borrowed', 'Returned', 'Overdue'
    FineAmount DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    FinePaid BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Borrow_Users FOREIGN KEY (UserID) REFERENCES Users(UserID),
    CONSTRAINT FK_Borrow_Books FOREIGN KEY (BookID) REFERENCES Books(BookID),
    CONSTRAINT CK_BorrowStatus CHECK (Status IN ('Borrowed', 'Returned', 'Overdue'))
);

-- 6. Indexes for Performance Optimization
CREATE NONCLUSTERED INDEX IX_Books_Title_Author ON Books(Title, Author);
CREATE NONCLUSTERED INDEX IX_Books_GenreID ON Books(GenreID);
CREATE NONCLUSTERED INDEX IX_Books_AvailableCopies ON Books(AvailableCopies);
CREATE NONCLUSTERED INDEX IX_BorrowRecords_UserID_Status ON BorrowRecords(UserID, Status);
CREATE NONCLUSTERED INDEX IX_BorrowRecords_DueDate ON BorrowRecords(DueDate) WHERE ReturnDate IS NULL;
