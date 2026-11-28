# మాటఖాతా (MaataKhata) — Voice-First Offline Kirana Ledger

**MaataKhata** is a high-contrast, offline-first voice ledger built for Indian Kirana stores. It understands Telugu-English code-switching, Hindi retail terms, and English—converting natural shopkeeper speech into itemized credit (*Baaki*) and cash (*Nagadu*) entries with zero required API keys.

## Quick Start (Docker)

```bash
docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000).

## Local Development

```bash
npm install
npm run dev
```

## Key Features
- **Zero-Secret-Key Execution:** Runs 100% locally with a deterministic Telugu-English Retail NLU Engine, Web Speech API (`SpeechRecognition` & `speechSynthesis`), and Web Audio confirmation chimes.
- **Offline-First IndexedDB Persistence:** Auto-seeds 4 Kirana customers (*Ramesh*, *Lakshmi*, *Srinivas*, *Anitha*) with atomic transaction updates and duplicate protection.
- **Multi-Turn Guardrails:** Handles missing item prices (`"Surf Excel dhara entha?"`), conversational cash overrides (`"Kaadu, 50 kaadu 100 ichaaru"`), and strict math invariants.
- **Ambient Noise Fallback:** Automatically unlocks oversized manual edit buttons after 2 failed voice attempts.
- **WhatsApp Receipt Sharing:** One-tap formatted Telugu + English itemized receipt with updated customer Baaki.
