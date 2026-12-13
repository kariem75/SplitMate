# SplitMate

Mobile bill-splitting application designed around **Use Cases 1–11** (exported from Google AI Studio UI prototypes, with **Use Case 12: Maintain System** excluded from scope).

## Planned & Core Capabilities
- **Expense & Bill Splitting:** Group expense tracking and split workflows (Use Cases 1–11).
- **Camera Bill Scanning:** Capture receipt photos via device camera/gallery to extract bill items and totals.
- **Transaction Proof Uploads:** Attach and manage payment/transaction verification proofs.
- **Google Sign-In:** Authenticate users via Google account.

## Local Setup

1. Install dependencies:
   ```bash
   npm install


   ### 2. How to Make Sure GitHub Always Has Your Latest Code

Whenever you add a file (like a camera component/service) or edit existing files locally, run those three Git commands in order. If you ever create or edit a file directly on GitHub.com first (for example, clicking **Add a README** on the repository page), run `git pull origin main` locally before pushing so Git does not reject your push[cite: 12].

1. Configure environment variables (see .env.example):
cp .env.example .env

2. Start the development server:
npm run dev

4. Keeping Code in Sync with GitHub
git add .
git commit -m "feat(camera): add receipt camera functionality and README"
git push origin main
