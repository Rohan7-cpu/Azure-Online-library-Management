# Recorded Video Presentation Walkthrough Script (10-15 Minutes)
**Project Title:** Cloud-Native Online Library Management System  
**Stack:** React (Vite SPA) • Azure App Service • Azure Cosmos DB • Azure Blob Storage • GitHub Actions CI/CD  
**Target Duration:** 12 to 14 Minutes  
**Audience:** Academic Instructors, Cloud Architects, and Evaluators  

---

## Presentation Timing & Slide Breakdown

| Timestamp | Slide / Visual | Key Talking Points & Objectives |
| :--- | :--- | :--- |
| **00:00 - 01:15** | Slide 1: Title & Presenter Introduction | Introduce self, student ID, project title, and agenda covering React frontend, Azure PaaS, and Cosmos DB. |
| **01:15 - 02:45** | Slide 2: Project Scope & Cloud Architecture | Present the Architecture Diagram showing React SPA -> Azure App Service -> Azure Cosmos DB & Blob Storage. |
| **02:45 - 04:30** | Slide 3: Frontend Architecture (React SPA) | Explain the choice of React with Vite for fast client rendering, component modularity, and real-time state updates. |
| **04:30 - 06:15** | Slide 4: Azure Cosmos DB NoSQL Setup | Detail Cosmos DB NoSQL API, document collections (`books`, `users`, `borrowRecords`), and partition keys (`/genre`, `/userId`). |
| **06:15 - 07:45** | Slide 5: Azure Blob Storage for Covers | Explain why unstructured images belong in Blob Storage (`book-covers` container) rather than the database. |
| **07:45 - 09:15** | Slide 6: Azure App Service & GitHub Actions | Show the GitHub CI/CD workflow (`azure-deploy.yml`) deploying React and Express automatically on `git push main`. |
| **09:15 - 11:45** | Slide 7: Live Application Walkthrough | **Live Screen Recording:** Show the running React UI at `http://localhost:8080`, test search, click "Borrow Book", show stock decrement, and return the book! |
| **11:45 - 13:00** | Slide 8: Azure Pricing Calculator Cost Analysis | Review the pricing breakdown: Cosmos DB Free Tier ($0.00), App Service B1 ($13.14/mo), Blob Storage ($0.25/mo) = **~$13.38/month**. |
| **13:00 - 14:15** | Slide 9: Security Posture & Performance | Highlight Key Vault secrets, TLS 1.3, Cosmos DB AES-256 encryption, and partition key distribution. |
| **14:15 - 15:00** | Slide 10: Conclusion & Repository Link | Show GitHub repo link QR code, summarize deliverables, thank the evaluators, and close. |

---

## Minute-by-Minute Speaking Script

### 1. Introduction (00:00 - 01:15)
> *"Hello everyone! My name is [Your Name], and welcome to my presentation on the **Online Library Management System architected on Microsoft Azure**. In this project, we built a modern full-stack cloud solution using a **React Single Page Application**, hosted on **Azure App Service**, powered by **Azure Cosmos DB** for high-performance NoSQL document storage, **Azure Blob Storage** for digital book covers, and continuous deployment via **GitHub Actions**."*

### 2. Architecture & Service Selection (01:15 - 02:45)
> *"Looking at our architecture diagram, we separate concerns across cloud layers:
> - **Client Tier:** A responsive React application built with Vite.
> - **Compute Tier:** Azure App Service running Linux Node.js 20, serving both the React frontend and our REST API.
> - **Data Tier:** Azure Cosmos DB using the Core NoSQL API. We organized data into three collections: `books` partitioned by `/genre`, `users` partitioned by `/email`, and `borrowRecords` partitioned by `/userId`.
> - **Storage Tier:** Azure Blob Storage holding book cover graphics in a dedicated `book-covers` container."*

### 3. Database Design: Azure Cosmos DB (04:30 - 06:15)
> *"Why Azure Cosmos DB instead of traditional relational databases? Cosmos DB gives us flexible JSON documents, guaranteed single-digit millisecond latency, and elastic horizontal scaling. By choosing `/genre` as our partition key for the books container, book catalog lookups and category filters execute with maximum RU efficiency. Furthermore, by utilizing the Azure Cosmos DB Free Tier, we receive 1,000 RU/s and 25 GB of storage completely free forever!"*

### 4. GitHub Actions CI/CD to Azure App Service (07:45 - 09:15)
> *"To ensure a modern DevOps lifecycle, we connected our GitHub repository to Azure App Service. Inside `.github/workflows/azure-deploy.yml`, whenever code is pushed to the `main` branch, GitHub Actions automatically checks out the repository, installs dependencies, compiles our React frontend using Vite, and deploys the production package straight to Azure App Service without manual FTP or downtime."*

### 5. Live Demonstration (09:15 - 11:45)
> *(Presenter shares screen showing `http://localhost:8080`)*
> *"Let's see the application in action. Here is our React frontend running on `http://localhost:8080`.
> - Notice our real-time search: as I type 'Clean Code', the catalog filters instantly.
> - I can filter by genres such as 'Computer Science' or 'Philosophy'.
> - Each card displays the high-resolution book cover streamed from Azure Blob Storage and real-time copy availability.
> - Watch what happens when I click **'Borrow Book'** on 'Effective Java': the available count drops from 2 to 1 in real time, a success notification appears, and the title is instantly added to **'My Loans'**.
> - In the **'My Loans'** tab, we see the 14-day due date. When I click **'Return Book'**, the system marks the loan complete and increments available stock back!"*

### 6. Pricing Calculator & Conclusion (11:45 - 15:00)
> *"Using the official Azure Pricing Calculator, our baseline production environment costs approximately **$13.38 per month**—with Azure Cosmos DB covered by the free tier discount, App Service B1 at $13.14, and Blob storage at $0.25.
> In conclusion, this project demonstrates a modern, scalable, secure, and cost-effective cloud system. Thank you for your time!"*
