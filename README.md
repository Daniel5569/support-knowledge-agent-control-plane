# Support Knowledge Agent Control Plane

For each customer support message, this demo finds the related help articles, prepares a reply, and says whether a person must approve it before it goes out.

![Support ticket queue with a rule-based draft, its cited articles and the policy decision](docs/screenshot.png)

*The screen with the 5 sample messages. The reply comes from a template and fixed rules, and automatic sending is blocked.*

This is a demonstration with 5 invented support messages and 6 invented help articles. There is no online demo.

## How it works

1. The program compares the words of the message with the words of the help articles.
2. It prepares a reply from a fixed template and lists the articles it used.
3. Fixed rules look for risks: refunds, cancellations, security, out-of-date articles, articles that disagree.
4. Risky actions, such as issuing a refund, are blocked.
5. A person can approve, reject or escalate the reply on the screen.

## Try it

You need Node.js 20.11 or later.

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Built with

Next.js, React, TypeScript, Python and JSON Schema.

## What works and what doesn't

- Works: article search, template replies, risk rules, approval screen, tests on the Python rules.
- No AI model is used. The confidence number is a formula, not a measured probability.
- Nothing is ever sent. Approvals change the screen only and are not saved.
- With the sample data every message needs approval. None is cleared for automatic sending.
- Search matches common words too, so unrelated articles are often listed. The password message also cites the refund policy.
- There are two copies of the rules, one in TypeScript and one in Python. The screen uses the first and never calls the second.

More: [technical details](docs/DETAILS.md).
