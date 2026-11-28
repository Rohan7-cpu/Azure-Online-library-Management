# Azure Pricing Calculator Cost Estimation Report (Updated Architecture)
**Project Name:** Cloud-Native Online Library Management System (React + Cosmos DB + Blob Storage)  
**Cloud Platform:** Microsoft Azure  
**Region Selected:** East US  
**Currency:** USD ($)  
**Evaluation Scope:** 1-Month Production Baseline & Free Dev/Test Comparison  

---

## 1. Executive Cost Summary

The system leverages Microsoft Azure Platform-as-a-Service (PaaS) and NoSQL cloud database architecture:
* **Frontend:** React Single Page Application (SPA)
* **Hosting / Compute:** Azure App Service (Linux B1 or Free F1)
* **NoSQL Database:** Azure Cosmos DB (Core NoSQL API)
* **Object Storage:** Azure Blob Storage (General Purpose v2, Hot Tier)
* **CI/CD Pipeline:** GitHub Actions linked to Azure App Service

| Service Parameter | Dev/Test Tier (Free Grant) | Baseline Production Tier | Scaled Enterprise Tier |
| :--- | :--- | :--- | :--- |
| **Azure App Service** | $0.00 (F1 Free) | $13.14 (B1 Basic - 1 Core, 1.75 GB) | $54.75 (S1 Standard) |
| **Azure Cosmos DB** | $0.00 (1,000 RU/s Free Tier Forever) | $0.00 - $1.50 (Serverless / Free Tier) | $23.36 (Standard 400 RU/s Autoscale) |
| **Azure Blob Storage** | $0.05 (1 GB Hot LRS) | $0.25 (10 GB Hot LRS + Operations) | $1.20 (50 GB Hot LRS + Operations) |
| **Outbound Data Egress** | $0.00 (First 100 GB Free) | $0.00 (Within 100 GB Free Egress) | $0.87 (100+ GB Outbound) |
| **Azure Key Vault** | $0.00 (Free Quota) | $0.03 (Secret Operations) | $0.50 (Secrets + Keys) |
| **TOTAL MONTHLY ESTIMATE** | **~$0.05 / Month** | **$13.42 - $14.89 / Month** | **$80.68 / Month** |
| **ANNUAL PROJECTED COST** | **~$0.60 / Year** | **~$160.00 / Year** | **$968.16 / Year** |

---

## 2. Granular Service Breakdown

### Service 1: Azure App Service (Hosting React + API)
* **Resource Type:** Web App on Linux
* **Pricing Plan:** Basic Tier (`B1`)
* **Compute:** 1 vCPU, 1.75 GB RAM, 10 GB Storage
* **Uptime:** 730 hours / month
* **Monthly Cost Subtotal:** **$13.14**
*(For student dev testing, the **F1 Free tier** is $0.00/month).*

### Service 2: Azure Cosmos DB (NoSQL Data Storage)
* **API:** Core (SQL) NoSQL API
* **Capacity Mode Options:**
  1. **Azure Cosmos DB Free Tier:** Microsoft provides **1,000 RU/s of throughput and 25 GB of storage FREE forever** per Azure subscription! This covers all library operations at **$0.00/month**.
  2. **Serverless Capacity Mode:** Pay only for consumed Request Units (RUs). At 500,000 monthly RUs (~10,000 catalog searches, checkouts, and returns) + 2 GB storage: **~$1.25 - $1.50/month**.
* **Monthly Cost Subtotal:** **$0.00 - $1.50**

### Service 3: Azure Blob Storage (Book Cover Images)
* **Account Type:** General Purpose v2 (StorageV2)
* **Access Tier:** Hot Tier
* **Redundancy:** Locally Redundant Storage (LRS)
* **Capacity:** 10 GB (~5,000 high-res book covers @ 2 MB avg) = $0.18
* **API Operations:** 10k PutBlob writes + 50k GetBlob reads = $0.03
* **Monthly Cost Subtotal:** **$0.25**

### Service 4: Azure Outbound Data Transfer & Key Vault
* **Internet Data Egress:** 15 GB/month (covered under Azure's monthly free 100 GB allowance) = $0.00
* **Azure Key Vault:** 10,000 secret requests (Cosmos DB keys & JWT secrets) = **$0.03**

---

## 3. Cost-Saving Strategies
1. **Activate Azure Cosmos DB Free Tier:** Ensures the entire database layer costs $0.00 indefinitely.
2. **Azure App Service Reservations:** 1-year reserved plan saves 35% on B1 compute.
3. **Blob Lifecycle Management:** Automatically transition book covers untouched after 180 days to Cool storage ($0.01/GB).
4. **GitHub Actions Free Runner Minutes:** 2,000 free CI/CD build minutes per month on public/private repositories.
