# Online Library Management System (React + Azure PaaS)

[![Azure App Service](https://img.shields.io/badge/Azure-App%20Service-blue.svg)](https://azure.microsoft.com/services/app-service/)
[![Azure Cosmos DB](https://img.shields.io/badge/Azure-Cosmos%20DB-0078D4.svg)](https://azure.microsoft.com/services/cosmos-db/)
[![Azure Blob Storage](https://img.shields.io/badge/Azure-Blob%20Storage-informational.svg)](https://azure.microsoft.com/services/storage/blobs/)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg)](https://react.dev/)
[![GitHub Actions](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF.svg)](https://github.com/features/actions)

A cloud-native Online Library Management System built with a **React** Single Page Application, **Azure App Service**, **Azure Cosmos DB** (NoSQL), **Azure Blob Storage**, and automated **GitHub Actions CI/CD**.

---

## 🏗️ Architecture Overview

```text
[ React Frontend SPA ]
          │ (HTTPS / TLS 1.3)
          ▼
[ Azure App Service (Node.js 20 Linux) ]
          │
  ┌───────┴────────────────────────┐
  ▼                                ▼
[ Azure Cosmos DB ]       [ Azure Blob Storage ]
- JSON Documents          - High-Res Cover Images
- books (/genre)          - Container: book-covers
- users (/email)          - Hot Tier / Public Read
- borrowRecords (/userId)
```

---

## 🚀 Quickstart: Running Locally

### 1. Install Dependencies & Build React Client
```bash
cd D:\online-library-system
npm run build
```

### 2. Start the Server
```bash
npm start
```
Open **[http://localhost:8080](http://localhost:8080)** in your browser to view the interactive React application!

---

## 🔄 GitHub & Azure Deployment Guide

### Step 1: Push Code to Your GitHub Account
1. Create a new repository on [GitHub](https://github.com/new) named `azure-online-library-system`.
2. In your terminal at `D:\online-library-system`:
   ```bash
   git init
   git add .
   git commit -m "Complete React and Azure Cosmos DB Library System"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/azure-online-library-system.git
   git push -u origin main
   ```

### Step 2: Connect GitHub to Azure App Service
1. In the **Azure Portal**, navigate to your App Service (`app-library-portal-prod`).
2. Go to **Deployment Center** > **Settings**.
3. Select **Source: GitHub**, authenticate, and choose `azure-online-library-system` / branch `main`.
4. Click **Save**. Azure automatically configures GitHub Actions using the `.github/workflows/azure-deploy.yml` workflow file!

---

## 💰 Azure Pricing Summary
* **Azure App Service (B1 Basic):** $13.14/month
* **Azure Cosmos DB (Free Tier):** $0.00/month (1,000 RU/s + 25 GB free forever)
* **Azure Blob Storage (10 GB Hot LRS):** $0.25/month
* **Total Estimated Cost:** **~$13.38 / Month**
