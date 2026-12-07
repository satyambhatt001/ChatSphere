# ChatSphere

## Overview

ChatSphere is a modern full-stack real-time chat platform designed to provide seamless, intelligent, and secure communication experiences. The application combines real-time messaging, user authentication, AI-powered capabilities, and scalable backend services to create a next-generation communication ecosystem.

Built using modern web technologies, ChatSphere focuses on performance, security, scalability, and user experience, making it suitable for personal, educational, and enterprise communication needs.

---

## Features

### Real-Time Messaging

* Instant one-to-one messaging
* Low-latency communication
* Real-time message delivery
* Typing indicators
* Online and offline user status

### Secure Authentication

* User registration and login
* Password hashing and encryption
* Session management
* Protected routes and APIs
* Authentication middleware

### User Management

* User profile creation
* Profile updates
* User search functionality
* Contact management

### AI-Powered Assistance

* Intelligent chat enhancements
* Smart response suggestions
* Automated conversation support
* AI integration for enhanced communication

### Media Sharing

* Image sharing support
* File upload functionality
* Media storage and retrieval

### Modern User Interface

* Responsive design
* Mobile-friendly layout
* Interactive components
* Clean and intuitive user experience
* Tailwind CSS styling

### High Performance

* Optimized frontend rendering
* Efficient API communication
* Scalable backend architecture
* Fast data retrieval mechanisms

---

## System Architecture

ChatSphere follows a layered architecture approach.

### Frontend Layer

Responsible for:

* User Interface
* Chat Windows
* Authentication Pages
* User Dashboard
* Message Rendering

### Backend Layer

Responsible for:

* REST APIs
* Authentication Services
* Business Logic
* Message Processing
* User Management

### Database Layer

Responsible for:

* User Data Storage
* Chat History
* Authentication Information
* Application Metadata

---

## Project Structure

```text
ChatSphere/
│
├── controllers/          # Request handling logic
├── db/                   # Database configuration
├── middleware/           # Authentication and security middleware
├── models/               # Database schemas and models
├── public/               # Static assets
├── routes/               # API route definitions
├── services/             # Business logic and utility services
├── src/                  # Frontend source code
│
├── app.js                # Application configuration
├── server.js             # Backend entry point
├── index.html            # Frontend root file
├── tailwind.config.js    # Tailwind CSS configuration
├── vite.config.js        # Vite configuration
└── README.md
```

---

## Technology Stack

### Frontend

* HTML5
* CSS3
* JavaScript (ES6+)
* Vite
* Tailwind CSS

### Backend

* Node.js
* Express.js

### Database

* MongoDB
* Mongoose

### Authentication

* JSON Web Tokens (JWT)
* Bcrypt

### Real-Time Communication

* Socket.IO

### Development Tools

* Git
* GitHub
* npm

---

## Installation

### Requirements

* Node.js 20+
* MongoDB (local or Atlas)
* A Google Gemini API key (for the `@ai` assistant)

### Setup

```bash
git clone https://github.com/satyambhatt001/ChatSphere.git
cd ChatSphere
cp .env.example .env   # then fill in your values
npm install
```

### Deploy for free

See [DEPLOY.md](DEPLOY.md): Vercel (frontend) + Render (backend) + MongoDB Atlas + Brevo, all on free plans.

### Run

```bash
npm run dev        # backend on :3000 and frontend on :5173
```

On macOS you can also double-click `start-chatsphere.command`, which checks MongoDB, installs packages and starts everything.

---

## Accounts and sign-in

* Sign up and log in with your **email and password**.
* Creating an account and resetting a password are confirmed with a **6-digit one-time code** sent by email.
* Codes expire after 10 minutes, allow 5 wrong tries, can be resent every 30 seconds, and are stored only as hashes.
* Email is sent over SMTP (e.g. Gmail with an app password). Until SMTP is set in `.env`, codes are printed in the server terminal.
* Every account gets a public ChatSphere ID (e.g. `CS-7K4Q9P`) that others enter to send a chat request.

### Auth API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | `{ name, email, password }` → emails a code |
| POST | `/auth/login` | `{ email, password }` → `{ user, token }` |
| POST | `/auth/verify` | `{ challengeId, code }` → creates the account, returns `{ user, token }` |
| POST | `/auth/resend` | `{ challengeId }` |
| POST | `/auth/forgot` | `{ email }` → emails a reset code |
| POST | `/auth/reset` | `{ challengeId, code, password }` → `{ user, token }` |

---

## Security Features

### Authentication Security

* JWT-based authentication
* Secure token validation
* Route protection

### Password Security

* Password hashing using bcrypt
* Secure credential storage

### API Security

* Middleware-based authorization
* Request validation
* Centralized error handling

### Data Security

* Secure database communication
* Input sanitization
* Protection against common web vulnerabilities

---

## Application Workflow

### User Registration Flow

```text
User
  ↓
Registration Form
  ↓
Validation
  ↓
Database Storage
  ↓
JWT Generation
  ↓
Dashboard Access
```

### Messaging Flow

```text
Sender
  ↓
Message Input
  ↓
Socket Connection
  ↓
Backend Processing
  ↓
Database Storage
  ↓
Receiver
```

---

## Future Enhancements

* Group Chats
* Voice Calling
* Video Calling
* End-to-End Encryption
* AI Chatbot Integration
* Message Reactions
* Message Scheduling
* Push Notifications
* Read Receipts
* Multi-language Support
* Dark Mode
* Cloud Media Storage

---

## Testing

Run tests using:

```bash
npm test
```

Generate test coverage reports:

```bash
npm run test:coverage
```

---

## Contributing

Contributions are welcome.

1. Fork the repository
2. Create a feature branch

```bash
git checkout -b feature/new-feature
```

3. Commit your changes

```bash
git commit -m "Added new feature"
```

4. Push the branch

```bash
git push origin feature/new-feature
```

5. Open a Pull Request

---

## Project Highlights

* Full-Stack Architecture
* Real-Time Communication
* AI-Enhanced Chat Experience
* Secure Authentication System
* Modular Backend Design
* Responsive Frontend
* Scalable Project Structure
* Industry-Standard Development Practices

---

