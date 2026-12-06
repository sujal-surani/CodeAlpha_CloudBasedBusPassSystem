# 🚌 Cloud-Based Bus Pass System

A scalable, high-availability digital bus pass booking and verification platform built with **Node.js**, **Amazon DynamoDB**, and **Terraform**, deployed on **AWS** behind an **Application Load Balancer** and **Auto Scaling Group**.

---

## 🎯 Project Objectives
- **Cloud-Hosted Booking Platform:** Seamless online bus pass generation and real-time verification.
- **Prevent Ticket Loss, Theft & Pricing Tampering:**
  - All fares are calculated strictly on the **server side** to prevent client-side price manipulation.
  - Each pass is issued with a unique Pass ID (`BP-XXXXXXXX`), a tamper-evident **SHA-256 security signature**, and a scannable **QR code**.
- **High Traffic & Scalability:** Dynamically provisions EC2 instances using an **AWS Auto Scaling Group (ASG)** with a **CPU Target Tracking** policy.
- **High Reliability:** Distributes traffic across multiple Availability Zones via an **Application Load Balancer (ALB)** backed by a shared **Amazon DynamoDB** database.

---

## 🏗️ Cloud Architecture

```text
                    +-------------------------------+
                    |       Internet / Users        |
                    +---------------+---------------+
                                    | HTTP (Port 80)
                                    v
                    +-------------------------------+
                    |  Application Load Balancer    |
                    |        (buspass-alb)          |
                    +-------+---------------+-------+
                            | Port 3000     | Port 3000
                            v               v
            +-------------------+       +-------------------+
            |   EC2 Instance 1  |       |   EC2 Instance 2  |
            |   (ap-south-1a)   |       |   (ap-south-1b)   |
            |   Node.js 22 App  |       |   Node.js 22 App  |
            +---------+---------+       +---------+---------+
                      |                           |
                      |   Auto Scaling Group      |
                      |   (Min: 1-2, Max: 3)      |
                      |   CPU Target: 50%         |
                      +-------------+-------------+
                                    | IAM Instance Profile
                                    v
                    +-------------------------------+
                    |       Amazon DynamoDB         |
                    |     Table: "BusPasses"        |
                    |    (PAY_PER_REQUEST Mode)     |
                    +-------------------------------+
```

---

## ✨ Key Features

- **Server-Side Pricing Engine:** Enforces route base fares (`City-Express`, `Airport-Shuttle`, `Metro-Feeder`, `Intercity-Direct`) and duration multipliers (`Daily`, `Weekly`, `Monthly`) on the backend.
- **Anti-Theft Verification:** Generates a QR code and SHA-256 hash per pass; conductors/users can verify any Pass ID in real time against DynamoDB.
- **Live Load Balancer Indicator:** Displays the active EC2 hostname (`ip-172-31-xx-xx`) and storage mode (`AWS DynamoDB` or `Local Memory`) in the UI header.
- **Automated Infrastructure as Code (IaC):** Entire AWS stack (DynamoDB, IAM, Security Groups, ALB, Launch Template, ASG, Scaling Policy) is provisioned with Terraform.
- **Zero-Downtime Rolling Updates:** Configured with ASG `instance_refresh` and ALB `/health` checks.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Node.js 22, Express.js, AWS SDK v3 (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`) |
| **Security & QR** | Node `crypto` (SHA-256), `uuid`, `qrcode` |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript |
| **Database** | Amazon DynamoDB (with local in-memory fallback for dev testing) |
| **Cloud & IaC** | AWS (EC2, ALB, Auto Scaling, IAM, CloudWatch, DynamoDB), Terraform |

---

## 📁 Project Structure

```text
CodeAlpha_CloudBasedBusPassSystem/
├── public/
│   └── index.html          # Booking & verification frontend UI
├── terraform/
│   ├── main.tf             # AWS infrastructure (DynamoDB, IAM, SG, ALB, LT, ASG)
│   ├── outputs.tf          # Outputs the live ALB URL
│   └── script.sh           # EC2 bootstrap script (Node.js 22 + app startup)
├── server.js               # Express API, pricing engine, DynamoDB & QR logic
├── package.json            # Node.js dependencies
├── .gitignore              # Excludes node_modules, .env, and Terraform state/cache
└── README.md
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Health check endpoint used by the AWS ALB Target Group |
| `GET` | `/api/server-info` | Returns active server hostname and database mode |
| `POST` | `/api/passes` | Calculates fare, stores pass in DynamoDB, returns Pass ID, SHA-256 hash & QR code |
| `GET` | `/api/passes/:passId` | Verifies an existing Pass ID against DynamoDB |

---

## 💻 Local Development Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/sujal-surani/CodeAlpha_CloudBasedBusPassSystem.git
   cd CodeAlpha_CloudBasedBusPassSystem
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Create a `.env` file** (uses local memory mode without needing AWS credentials)
   ```env
   PORT=3000
   AWS_REGION=ap-south-1
   DYNAMODB_TABLE=BusPasses
   USE_LOCAL_DB=true
   ```

4. **Start the server**
   ```bash
   node server.js
   ```
   Open `http://localhost:3000` in your browser.

---

## ☁️ Deploying to AWS with Terraform

### Prerequisites
- [AWS CLI](https://aws.amazon.com/cli/) configured with valid credentials (`aws configure`)
- [Terraform](https://developer.hashicorp.com/terraform/downloads) installed (`>= 1.5`)

### Deploy
```bash
cd terraform
terraform init
terraform apply -auto-approve
```
Once complete, Terraform will print the **Application Load Balancer DNS URL**. Wait 2–3 minutes for the EC2 instances to finish bootstrapping and pass `/health` checks, then open the URL in your browser.

### Tear Down (Avoid Ongoing Charges)
```bash
cd terraform
terraform destroy -auto-approve
```

---

## 👨‍💻 Author
**Sujal Surani**  
Cloud Computing Intern — **CodeAlpha**  
GitHub: [@sujal-surani](https://github.com/sujal-surani)