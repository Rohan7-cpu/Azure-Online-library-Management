# Cloud-Native Online Library Management System

[![Azure App Service](https://img.shields.io/badge/Azure-App%20Service%20(Node%2022%20LTS)-0078D4.svg?logo=microsoftazure)](https://azure.microsoft.com/services/app-service/)
[![Azure Cosmos DB](https://img.shields.io/badge/Azure-Cosmos%20DB%20(NoSQL)-0089D6.svg?logo=microsoftazure)](https://azure.microsoft.com/services/cosmos-db/)
[![Azure Blob Storage](https://img.shields.io/badge/Azure-Blob%20Storage-0078D4.svg?logo=microsoftazure)](https://azure.microsoft.com/services/storage/blobs/)
[![React](https://img.shields.io/badge/Frontend-React%2018%20(Vite)-61DAFB.svg?logo=react)](https://react.dev/)
[![CI/CD](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF.svg?logo=githubactions)](https://github.com/features/actions)

A production-grade, cloud-native Online Library Management System developed with **React 18 (Vite)**, a **Node.js Express REST API**, **Azure Cosmos DB (NoSQL)**, **Azure Blob Storage**, and fully automated **GitHub Actions CI/CD** deployment to **Azure App Service**.

---

## 🌐 Live Production Links

* **Live Web Application:** [https://app-library-rohan-b3gkf0crf7f9brd9.westus3-01.azurewebsites.net](https://app-library-rohan-b3gkf0crf7f9brd9.westus3-01.azurewebsites.net)
* **System Health Probe:** [https://app-library-rohan-b3gkf0crf7f9brd9.westus3-01.azurewebsites.net/health](https://app-library-rohan-b3gkf0crf7f9brd9.westus3-01.azurewebsites.net/health)
* **GitHub Repository:** [https://github.com/Rohan7-cpu/Azure-Online-library-Management](https://github.com/Rohan7-cpu/Azure-Online-library-Management)

---

## 🏗️ Cloud-Native Architecture

![Cloud Architecture Flowchart](./architecture_flowchart.png)

```text
                     ┌────────────────────────────────────────┐
                     │          React 18 Frontend SPA         │
                     │  (Vite Bundled, Responsive Dark/Light) │
                     └───────────────────┬────────────────────┘
                                         │ HTTPS / TLS 1.3
                                         ▼
                     ┌────────────────────────────────────────┐
                     │        Azure App Service (Linux)       │
                     │          Runtime: Node.js 22 LTS       │
                     │         App: app-library-rohan         │
                     └───────────────────┬────────────────────┘
                                         │
                 ┌───────────────────────┴───────────────────────┐
                 │                                               │
                 ▼                                               ▼
┌─────────────────────────────────┐             ┌─────────────────────────────────┐
│     Azure Cosmos DB (NoSQL)     │             │       Azure Blob Storage        │
│   Account: cosmos-library-rohan │             │    Account: stlibrary24027      │
│     Database: library-db        │             │     Container: book-covers      │
├─────────────────────────────────┤             ├─────────────────────────────────┤
│ • books (Partition: /genre)     │             │ • Stores binary cover images    │
│ • users (Partition: /email)     │             │ • Anonymous public Blob read    │
│ • borrowRecords (/userId)       │             │ • Direct CDN streaming to React │
└─────────────────────────────────┘             └─────────────────────────────────┘
```

---

## 📊 Azure Cost Management & Pricing Calculator Report

This architecture was designed with enterprise cost-efficiency in mind, leveraging Microsoft Azure's Free Tier benefits to deliver **production-level performance at $0.00/month**.

### 1. Cost Breakdown: Current Configuration (Free Tier Active)

| Azure Resource | Service SKU / Tier | Configuration Specifications | Monthly Cost |
| :--- | :--- | :--- | :--- |
| **Azure App Service** | Free (F1 Plan) | Linux, 1 GB RAM, 60 CPU minutes/day, Node 22 LTS | **$0.00** |
| **Azure Cosmos DB** | Core NoSQL (Free Tier) | 1,000 RU/s shared throughput + 25 GB storage free forever | **$0.00** |
| **Azure Blob Storage** | Standard (Hot / LRS) | `book-covers` container, ~10 MB storage, read operations | **$0.00** *(< $0.01)* |
| **GitHub Actions** | Public Repository | Unlimited CI/CD build minutes for public repos | **$0.00** |
| **Total Monthly Cost** | — | **Complete Cloud-Native Production Stack** | **$0.00 / month** |

---

### 2. Cost Breakdown: Production Scaling Tier (Dedicated 99.95% SLA)

For enterprise scale supporting 10,000+ daily active users:

| Azure Resource | Scaled SKU | Specifications | Monthly Cost |
| :--- | :--- | :--- | :--- |
| **Azure App Service** | Basic (B1) | 1 Core, 1.75 GB RAM, dedicated VM, custom domain, SSL | **$13.14** |
| **Azure Cosmos DB** | Free Tier Applied | 1,000 RU/s + 25 GB free forever, standard burst capacity | **$0.00** |
| **Azure Blob Storage** | Standard Hot LRS | 10 GB cover image storage + 100,000 read operations | **$0.24** |
| **Total Scaled Cost** | — | **Full Dedicated Production Environment** | **~$13.38 / month** |

---

### 3. Key Cost Optimization Strategies Implemented
1. **Cosmos DB Free Tier Discount:** Opted-in on account `cosmos-library-rohan` granting the first 1,000 RU/s and 25 GB storage completely free for the life of the subscription.
2. **Shared Database Throughput:** Configured database-level shared throughput (`throughput: 400 RU/s`) across `books`, `users`, and `borrowRecords` containers, eliminating redundant per-container minimums (400 RU/s × 3 = 1,200 RU/s) and staying well within the free allowance.
3. **Blob Storage Separation:** High-resolution book covers are stored directly in Azure Blob Storage rather than Cosmos DB, avoiding expensive database document expansion and maximizing cost efficiency.

---

## 🗄️ Database Schema & Storage Design

### Database: `library-db` (Azure Cosmos DB Core NoSQL API)

#### 1. `books` Container (Partition Key: `/genre`)
```json
{
  "id": "book-1",
  "isbn": "978-0132350884",
  "title": "Clean Code: A Handbook of Agile Software Craftsmanship",
  "author": "Robert C. Martin",
  "publisher": "Prentice Hall",
  "publicationYear": 2008,
  "genre": "Computer Science",
  "coverImageURL": "https://stlibrary24027.blob.core.windows.net/book-covers/cover-book-1-clean-code--a-handbo.jpg",
  "totalCopies": 5,
  "availableCopies": 4,
  "shelfLocation": "A1-04",
  "isActive": true
}
```

#### 2. `users` Container (Partition Key: `/email`)
```json
{
  "id": "user-1732811942000",
  "fullName": "Rohan Panda",
  "email": "rohan@example.com",
  "passwordHash": "$2a$10$e7K0X... (bcrypt hashed with 10 salt rounds)",
  "role": "Member",
  "maxBorrowLimit": 5,
  "isActive": true,
  "createdAt": "2026-11-28T21:50:00.000Z"
}
```

#### 3. `borrowRecords` Container (Partition Key: `/userId`)
```json
{
  "id": "borrow-1732812050000",
  "userId": "user-1732811942000",
  "bookId": "book-1",
  "bookTitle": "Clean Code: A Handbook of Agile Software Craftsmanship",
  "genre": "Computer Science",
  "borrowDate": "2026-11-28T21:51:00.000Z",
  "dueDate": "2026-12-12T21:51:00.000Z",
  "returnDate": null,
  "status": "Borrowed",
  "fineAmount": 0.00
}
```

### Storage: `book-covers` (Azure Blob Storage Account `stlibrary24027`)
* **Access Level:** Anonymous Read Access for Blobs (`Blob`).
* **Format:** JPEG / PNG images with standard MIME type headers (`image/jpeg`).
* **Direct URL Scheme:** `https://stlibrary24027.blob.core.windows.net/book-covers/<filename>.jpg`

---

## 🔌 REST API Specification

| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | No | System health check (probes Cosmos DB and Blob Storage connectivity) |
| `POST` | `/api/auth/register` | No | Registers a new user with bcrypt password hashing in Cosmos DB |
| `POST` | `/api/auth/login` | No | Validates credentials and returns signed JWT token |
| `GET` | `/api/auth/me` | Yes (Bearer) | Validates active session token and returns user profile |
| `GET` | `/api/books` | No | Retrieves catalog with optional `search`, `genre`, and `availableOnly` filters |
| `GET` | `/api/my-loans` | Yes (Bearer) | Fetches active borrowed books for the logged-in user |
| `POST` | `/api/borrow` | Yes (Bearer) | Borrows a book, decrements available copies, creates loan record |
| `POST` | `/api/return` | Yes (Bearer) | Returns a book, increments stock, calculates overdue fines |
| `POST` | `/api/books/:id/cover` | Yes (Bearer) | Uploads new book cover to Azure Blob Storage via Multer |

---

## 🛠️ Local Development & Build

### Prerequisites
* Node.js 18+ or 22 LTS
* Azure Subscription with Cosmos DB and Storage Account (or runs seamlessly on automatic local mock engine)

### Setup & Run
```bash
# 1. Clone the repository
git clone https://github.com/Rohan7-cpu/Azure-Online-library-Management.git
cd Azure-Online-library-Management

# 2. Install all root and client dependencies, then build React
npm run install:all
npm run build

# 3. Start the application
npm start
```

Visit `http://localhost:8080` to experience the full application locally!

---

## 👥 Authors & Acknowledgments

* **Lead Cloud Engineer:** Rohan Panda
* **Cloud Platform:** Microsoft Azure
* **License:** MIT License
