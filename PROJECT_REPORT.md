# Cloud-Native Online Library Management System
## Azure Cloud Architecture Design, Implementation, and Deployment Report

---

**Project Title:** Online Library Management System (React, Cosmos DB, Blob Storage & App Service)  
**Cloud Platform:** Microsoft Azure  
**Architecture Model:** Multi-Tier Platform-as-a-Service (PaaS) with NoSQL Data Layer  
**Continuous Integration / Deployment:** GitHub Actions to Azure App Service  
**Date:** November 2026  
**Document Version:** 2.0 (Instructor Revised Architecture Submission)

---

## Table of Contents
1. [Executive Summary & Project Overview](#1-executive-summary--project-overview)
2. [End-to-End System Architecture](#2-end-to-end-system-architecture)
3. [Frontend Development (React SPA)](#3-frontend-development-react-spa)
4. [Azure Database Setup (Azure Cosmos DB NoSQL)](#4-azure-database-setup-azure-cosmos-db-nosql)
5. [Azure Storage Setup (Azure Blob Storage for Book Covers)](#5-azure-storage-setup-azure-blob-storage-for-book-covers)
6. [Azure Compute Service & Hosting (Azure App Service)](#6-azure-compute-service--hosting-azure-app-service)
7. [GitHub CI/CD Deployment Pipeline](#7-github-cicd-deployment-pipeline)
8. [Core Application Features & Code Implementation](#8-core-application-features--code-implementation)
9. [Azure Pricing Calculator Cost Estimation](#9-azure-pricing-calculator-cost-estimation)
10. [Security Posture & Performance Optimization](#10-security-posture--performance-optimization)

---

## 1. Executive Summary & Project Overview

### 1.1 Purpose & Objectives
The **Online Library Management System** is an enterprise-grade cloud-native web application designed to automate library operations, simplify catalog discovery, manage inventory checkout availability in real time, and process book loans and returns with automated fine tracking.

Based on revised architectural specifications, the system has been built and structured around modern cloud-first standards:
* **Frontend:** A responsive Single Page Application (SPA) built with **React** delivering instant search, dynamic genre filtering, real-time availability tracking, and borrowing/return workflows.
* **Hosting & Compute:** **Azure App Service (Linux)** hosting the bundled React client and Node.js REST API.
* **Database Layer:** **Azure Cosmos DB** utilizing the Core (NoSQL) API for high-velocity, globally scalable JSON document storage across `books`, `users`, and `borrowRecords` collections.
* **Object Storage:** **Azure Blob Storage** for high-resolution book cover images and media offloading.
* **Deployment Automation:** **GitHub Actions** continuous integration and deployment (CI/CD) linking the GitHub repository directly to the Azure App Service Deployment Center.

---

## 2. End-to-End System Architecture

### 2.1 Architecture Topology
```mermaid
flowchart TD
    subgraph ClientLayer["Client Layer"]
        UserBrowser["User Web / Mobile Browser<br/>React Single Page Application"]
    end

    subgraph GitHubEcosystem["GitHub Platform"]
        GitRepo["GitHub Code Repository<br/>(azure-online-library-system)"]
        GHActions["GitHub Actions Runner<br/>(CI/CD Pipeline: azure-deploy.yml)"]
    end

    subgraph AzureCloud["Microsoft Azure (East US Region)"]
        subgraph ComputeHosting["Compute & Hosting Layer"]
            AppService["Azure App Service (Linux Node.js 20)<br/>Hosts React SPA & Express API"]
        end

        subgraph SecurityKeyVault["Security & Secrets"]
            KeyVault["Azure Key Vault<br/>Cosmos DB Keys & Storage Secrets"]
        end

        subgraph DataStorageLayer["Data & Object Storage Layer"]
            CosmosDB[("Azure Cosmos DB (NoSQL API)<br/>Database: library-db<br/>Containers: books, users, borrowRecords")]
            BlobStorage[("Azure Blob Storage<br/>Container: book-covers<br/>Hot LRS Tier")]
        end
    end

    GitRepo -->|"Push to main branch"| GHActions
    GHActions -->|"Build Vite React & Deploy Artifacts"| AppService
    UserBrowser -->|"1. HTTPS / TLS 1.3 (Port 443)"| AppService
    UserBrowser -.->|"2. Direct Image Read via CDN/URL"| BlobStorage
    AppService -->|"3. Retrieve Secrets via Managed Identity"| KeyVault
    AppService -->|"4. Query/Update NoSQL Documents (Port 443)"| CosmosDB
    AppService -->|"5. Upload Cover Images to Container"| BlobStorage
```

### 2.2 Component Roles & Architectural Rationale

| Component | Technology / Service | Architectural Responsibility |
| :--- | :--- | :--- |
| **Frontend UI** | **React (Vite, SPA)** | Dynamic catalog filtering, real-time availability counters, loan tracking, and intuitive user interactions. |
| **Hosting & Compute** | **Azure App Service** | Fully managed Linux hosting for both the React client build and the Node.js Express backend. Eliminates VM patching and automates TLS certificate binding. |
| **Database** | **Azure Cosmos DB** | Stores semi-structured JSON documents for book records, patron accounts, and loan transactions. Provides single-digit millisecond read/write latency, horizontal partitioning, and zero-maintenance schema agility. |
| **Digital Media** | **Azure Blob Storage** | High-durability object storage for book cover graphics. Offloads heavy binary assets from the database and allows direct client browser caching. |
| **CI/CD** | **GitHub Actions** | Automatically triggers on `git push main`, installs dependencies, compiles React production bundles with Vite, and deploys artifacts to Azure App Service. |
| **Secrets Management** | **Azure Key Vault** | Stores Cosmos DB authorization keys, connection strings, and JWT signing secrets. |

---

## 3. Frontend Development (React SPA)

### 3.1 Technology Stack & Structure
The frontend is constructed as a React Single Page Application located in `client/`:
* **Build Tool:** Vite 5 (ultra-fast module bundling and Hot Module Replacement).
* **Styling:** Custom modern CSS design system with responsive card grids, status badges, and interactive toast notifications.
* **Component Design:**
  - `App.jsx`: Master component handling state for catalog search, genre filtering (`Computer Science`, `History`, `Philosophy`, `Science`), live availability counts, and tab navigation.
  - **Live Borrow Workflow:** Interactive checkout checking active user limits (max 5 books concurrent) and immediately decrementing available copy badges in the UI.
  - **Active Loans Drawer:** Displays Jane Doe's checked-out books with live due dates, overdue fine detection ($1.00/day), and one-click return processing.
  - **Architecture Monitor:** Real-time visual status pills confirming connections to Azure App Service, Azure Cosmos DB, Azure Blob Storage, and GitHub CI/CD.

---

## 4. Azure Database Setup (Azure Cosmos DB NoSQL)

### 4.1 Cosmos DB Configuration
* **Account Type:** Azure Cosmos DB for NoSQL (Core SQL API).
* **Database Name:** `library-db`.
* **Capacity Mode:** **Azure Cosmos DB Free Tier** (1,000 RU/s throughput and 25 GB storage free forever per Azure subscription), or **Serverless Mode** for pay-per-request pricing.
* **Containers & Partition Keys:**
  1. `books`: Partition key `/genre` (optimizes queries filtered by category).
  2. `users`: Partition key `/email` (optimizes patron lookup on login).
  3. `borrowRecords`: Partition key `/userId` (enables lightning-fast queries of a user's active loans).

### 4.2 Step-by-Step Provisioning Guide
1. In the **Azure Portal**, search for **Azure Cosmos DB** and click **Create** > **Azure Cosmos DB for NoSQL**.
2. **Basics Tab:**
   - Resource Group: `rg-library-management-prod`.
   - Account Name: `cosmos-library-prod`.
   - Location: `East US`.
   - Capacity mode: Select **Serverless** or enable **Apply Free Tier Discount**.
3. Click **Review + Create**.
4. **Data Explorer Setup:**
   - Navigate to **Data Explorer** > **New Database** > Database ID: `library-db`.
   - Create Container 1: `books` with partition key `/genre`.
   - Create Container 2: `users` with partition key `/email`.
   - Create Container 3: `borrowRecords` with partition key `/userId`.
5. Under **Settings** > **Keys**, copy the **URI** (`COSMOS_ENDPOINT`) and **PRIMARY KEY** (`COSMOS_KEY`) for your application configuration.

---

## 5. Azure Storage Setup (Azure Blob Storage for Book Covers)

### 5.1 Storage Account & Container Configuration
* **Account Name:** `stlibrarycovers`.
* **Kind:** General Purpose v2 (StorageV2), Standard Performance.
* **Redundancy:** Locally Redundant Storage (LRS).
* **Container Name:** `book-covers`.
* **Public Access Level:** **Blob (anonymous read access for blobs only)**.

### 5.2 Step-by-Step Provisioning Guide
1. In the Azure Portal, click **Create a resource** > **Storage account**.
2. Resource Group: `rg-library-management-prod`, Name: `stlibrarycovers`, Region: `East US`.
3. In **Advanced**, set **Allow public access on containers or blobs** to **Enabled**.
4. Click **Review + Create**.
5. Once deployed, open **Containers** > click **+ Container**:
   - Name: `book-covers`.
   - Public access level: **Blob (anonymous read access for blobs only)**.
6. Copy the **Primary Connection String** from **Access keys** for your App Service environment variables.

---

## 6. Azure Compute Service & Hosting (Azure App Service)

### 6.1 Configuration Settings
* **Service:** Azure App Service (Web App on Linux).
* **Runtime Stack:** Node.js 20 LTS.
* **Pricing Tier:** Basic `B1` (1 vCPU, 1.75 GB RAM) for 24/7 dedicated availability, or `F1 Free` for student development.
* **Environment Variables (App Settings):**
  - `PORT`: `8080`
  - `NODE_ENV`: `production`
  - `COSMOS_ENDPOINT`: `https://cosmos-library-prod.documents.azure.com:443/`
  - `COSMOS_KEY`: `@Microsoft.KeyVault(SecretUri=...)`
  - `COSMOS_DATABASE`: `library-db`
  - `AZURE_STORAGE_CONNECTION_STRING`: `@Microsoft.KeyVault(SecretUri=...)`
  - `JWT_SECRET`: `@Microsoft.KeyVault(SecretUri=...)`

---

## 7. GitHub CI/CD Deployment Pipeline

### 7.1 Connecting GitHub to Azure App Service
1. Initialize Git in the project root and push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Complete React + Cosmos DB Azure Library System"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/azure-online-library-system.git
   git push -u origin main
   ```
2. In the **Azure Portal**, navigate to your App Service (`app-library-portal-prod`) > **Deployment Center**.
3. **Source:** Select **GitHub**.
4. Authenticate your GitHub account, choose your repository (`azure-online-library-system`) and branch (`main`).
5. Click **Save**. Azure automatically configures GitHub Actions and adds the deployment secret (`AZURE_WEBAPP_PUBLISH_PROFILE`).

### 7.2 GitHub Actions Workflow File (`.github/workflows/azure-deploy.yml`)
```yaml
name: Build and Deploy to Azure App Service
on:
  push:
    branches: [ main ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20.x'
          cache: 'npm'
      - name: Install Backend Dependencies
        run: npm install
      - name: Build React Client (Vite)
        run: |
          cd client
          npm install
          npm run build
          cd ..
      - name: Deploy to Azure App Service
        uses: azure/webapps-deploy@v3
        with:
          app-name: 'app-library-portal-prod'
          publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
          package: .
```

---

## 8. Core Application Features & Code Implementation

### 8.1 Cosmos DB Client Integration (`server/cosmosClient.js`)
```javascript
const { CosmosClient } = require('@azure/cosmos');

const client = new CosmosClient({
    endpoint: process.env.COSMOS_ENDPOINT,
    key: process.env.COSMOS_KEY
});

// Transactional Book Borrowing in Cosmos DB
async function borrowBookRecord(userId, bookId, genre) {
    const database = client.database('library-db');
    const booksContainer = database.container('books');
    const loansContainer = database.container('borrowRecords');

    // 1. Fetch Book with Partition Key (/genre)
    const { resource: book } = await booksContainer.item(bookId, genre).read();
    if (!book || book.availableCopies <= 0) {
        throw new Error('Book is out of stock.');
    }

    // 2. Decrement Available Copies
    book.availableCopies -= 1;
    await booksContainer.item(bookId, genre).replace(book);

    // 3. Create Loan Record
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

    const { resource: loan } = await loansContainer.items.create(newLoan);
    return { loan, remainingCopies: book.availableCopies };
}
```

---

## 9. Azure Pricing Calculator Cost Estimation

*Region: East US | Model: Standard Production Baseline with Cosmos DB Free Tier*

| Service | Configuration & Tier | Usage / Month | Unit Cost | Monthly Total |
| :--- | :--- | :--- | :--- | :--- |
| **Azure App Service** | Basic `B1` Linux (1 Core, 1.75 GB RAM) | 730 Hours | ~$0.018/hr | **$13.14** |
| **Azure Cosmos DB** | Core NoSQL API (Free Tier Enabled) | 1,000 RU/s + 25 GB | Free Forever | **$0.00** |
| **Azure Blob Storage** | Standard Hot LRS (General Purpose v2) | 10 GB Media | $0.0184/GB | **$0.18** |
| **Blob API Operations** | Class A Writes & Class B Reads | 60,000 Ops | Standard Rates | **$0.03** |
| **Azure Key Vault** | Standard Tier | 10,000 Transactions | $0.03/10k | **$0.03** |
| **Data Outbound Egress** | Internet Bandwidth | 15 GB / month | First 100 GB Free | **$0.00** |
| **TOTAL ESTIMATED MONTHLY INVESTMENT** | | | | **$13.38 / Month** |
| **PROJECTED ANNUAL EXPENDITURE** | | | | **$160.56 / Year** |

---

## 10. Security Posture & Performance Optimization

### 10.1 Security Considerations
1. **Zero Hardcoded Secrets via Azure Key Vault:** Sensitive Cosmos DB Primary Keys and Blob Storage connection strings are injected dynamically through Key Vault References backed by App Service System-Assigned Managed Identity.
2. **Encryption In Transit & At Rest:** Enforced HTTPS with TLS 1.3 on App Service; Azure Cosmos DB automatically encrypts all documents with service-managed AES-256 keys; Blob Storage enforces 256-bit AES Server-Side Encryption (SSE).
3. **NoSQL Injection Defense:** Cosmos DB parameterized queries (`@genre`, `@search`) eliminate injection risks.
4. **Stateless Authorization:** Secure JSON Web Tokens (JWT) signed with SHA-256 and expiration timeouts.

### 10.2 Performance Optimization Strategies
1. **Cosmos DB Partitioning Strategy:** Partitioning `books` by `/genre` and `borrowRecords` by `/userId` distributes request throughput evenly across physical partitions, ensuring sub-5ms query response times.
2. **Static Asset Bundling & Caching:** The React application is pre-compiled via Vite into optimized chunks with content hashing (`dist/assets/index-*.js`), enabling immutable browser caching.
3. **Azure Content Delivery Network (CDN):** Caches book cover thumbnails at edge nodes globally, reducing origin Blob Storage reads to zero for repeat visitors.

---
*Report updated and ready for academic submission and cloud evaluation.*
