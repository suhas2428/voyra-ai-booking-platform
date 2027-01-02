# VOYRA AI

Book bus tickets, movie tickets and bike rides across Tamil Nadu and nearby cities, by hand or by talking to **Voyra**, a voice agent that understands Tamil, English and Tanglish.

This is a college project. Every bus, film, theatre, booking and payment is demo data, and no money is ever taken.

**Status:** Phase 1 (the website, used by hand) and Phase 2 (booking by voice) are both complete. Voyra has not yet been run with a real Gemini key, a real microphone or a real Gemini voice: see [Test the real microphone](#test-the-real-microphone).

## Contents

1. [What you can do](#what-you-can-do)
2. [Set it up](#set-it-up)
3. [Turn on the AI](#turn-on-the-ai)
4. [Send tickets on WhatsApp](#send-tickets-on-whatsapp)
5. [Commands](#commands)
6. [Architecture](#architecture)
7. [How Voyra works](#how-voyra-works)
8. [How a seat stays yours](#how-a-seat-stays-yours)
9. [Security](#security)
10. [Test the real microphone](#test-the-real-microphone)
11. [3-minute demo script](#3-minute-demo-script)
12. [12 likely viva questions](#12-likely-viva-questions)
13. [Put it online](#put-it-online)
14. [Known limits](#known-limits)
15. [If something goes wrong](#if-something-goes-wrong)

## What you can do

- **Bus:** search 12 cities, filter and sort, pick seats on a real deck layout, choose boarding and dropping points, add passengers, pay with demo money, get a QR ticket.
- **Movies:** choose a city, film, showtime and seats in 8 theatres.
- **Bike:** compare estimated fares and times for Rapido, Uber, Ola and Namma Yatri, see the cheapest, the fastest and the best overall with the reason, then open the provider's site or book a demo ride.
- **Voice:** tap **Talk to Voyra** on any page and say what you want. Results open, seats light up and the summary fills in as you talk. You can also type to Voyra.
- **WhatsApp ticket:** every booking asks for a WhatsApp number and makes a one-page PDF ticket for it. See [Send tickets on WhatsApp](#send-tickets-on-whatsapp).
- **My bookings:** upcoming and past trips, QR tickets, and cancellation with a refund worked out before you confirm.

You only need an account at checkout, and the booking continues after you log in.

## Set it up

You need [Node.js](https://nodejs.org) 22.12 or newer. Check with `node --version`.

### Option A: a free hosted Supabase project (easiest)

1. Open this folder in a terminal and install the packages:

   ```bash
   npm install
   ```

2. Create a free project at [supabase.com](https://supabase.com). Wait until it is ready.
3. Open **SQL Editor** in the dashboard. Paste and run these four files, one at a time, **in this order**:
   1. `supabase/migrations/20270101000100_tables.sql`
   2. `supabase/migrations/20270101000200_functions.sql`
   3. `supabase/migrations/20270101000300_security.sql`
   4. `supabase/migrations/20270102000100_ticket_deliveries.sql`
4. Open **Authentication > Sign In / Providers**. Under **User Signups**, turn **Confirm email** off and save. Leave the **Email** provider itself on. Supabase's built-in email is heavily rate limited, so this keeps a live demo safe. (Confirmation does work if you leave it on and add your own email service.)
5. Copy the settings file:

   ```bash
   cp .env.example .env.local
   ```

6. Fill in `.env.local` with the project URL, the publishable key and the secret key from **Project Settings > API Keys**.
7. Add the demo data:

   ```bash
   npm run demo:reset
   ```

8. Start the site and open <http://localhost:3000>:

   ```bash
   npm run dev
   ```

### Option B: everything on your computer

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) running. The first start downloads several images.

```bash
npm install
```

```bash
npm run db:start
```

That starts Supabase, creates the tables, and prints the URL and keys. Copy them into `.env.local` as in steps 5 and 6 above, then run `npm run demo:reset` and `npm run dev`.

### Keep the demo data fresh

Trips exist for **today and the next 13 days**. Run this on the morning of your demo:

```bash
npm run demo:refresh
```

It adds the missing days, removes days that have passed and keeps every booking. Running it twice is harmless.

## Turn on the AI

Without a key, Voyra runs in **Demo Mode**: scripted replies that book real demo tickets and need no internet AI. The panel always says when it is on. With a key, Gemini understands freer speech, and Voyra speaks with a natural voice in Tamil and English.

1. Create a free key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Put it in `.env.local` and restart the site:

   ```text
   GEMINI_API_KEY=your-key
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_BACKUP_MODEL=gemini-3.8-flash
   GEMINI_VOICE_MODEL=gemini-3.8-flash-lite-tts
   GEMINI_BACKUP_VOICE_MODEL=gemini-3.8-flash-tts
   ```

Google retires models often, so if you see errors, check its [list of retired models](https://ai.google.dev/gemini-api/docs/deprecations) and change the name. Check which models have free quota, and how much, in AI Studio. On the free tier Google may use your text to improve its products, so use made-up names in demos.

### Voyra's voice

| | Voice | Tamil |
| --- | --- | --- |
| Questions that never change, such as "எந்த ஊருக்குப் போகணும்?" | Recordings of the natural voice, in `public/voice` | On every device, with or without a key |
| Answers that change, such as prices and times, with a Gemini key | The same voice, live, from [Gemini text to speech](https://ai.google.dev/gemini-api/docs/speech-generation) | On every device, until the free limit is used up |
| The same answers in Tamil without a key, or after the limit | Joined from about 1,000 recorded parts: cities, prices, times, bus names and pieces of sentences (`lib/voice/joined.ts`, `public/voice/parts`). Another speaker recorded them, and keeps talking for the rest of the visit | On every device. A passenger's name was never recorded, so Voyra asks you to check it on the screen |
| The same answers in English | The clearest English voice on your device | |

**The free limits are small.** Google's own messages in January 2027 named these: 3 natural answers a minute and 10 a day from the Lite voice model, 15 requests a minute for the Flash-Lite AI model, and 5 a minute and 20 a day for the Flash AI model. They restart at midnight Pacific time. One booking uses about 4 live answers, and there are two voice models, so expect a few bookings a day in the natural voice. **Do not use them up just before your demo.** When they run out, every booking still works.

**How a reply is made.** Gemini decides what to do and calls the booking tools. Each tool result carries a ready sentence written by us (`lib/agent/next-line.ts`), in everyday Tamil, Tanglish or English, which ends with the next question. Gemini can choose that sentence or write its own. If both Gemini models are busy, Voyra's own rules read the conversation again and carry on, and the panel says so.

If you change a sentence, a city or a film, a test fails until you record it again. Both ways need [ffmpeg](https://ffmpeg.org):

- Fixed questions, with Gemini's voice: `npm run voice:record -- https://your-site.vercel.app`.
- Tamil parts, with the open [AI4Bharat Indic-TTS](https://github.com/AI4Bharat/Indic-TTS) voice, which runs on your computer without any limit. Download and unzip [`ta.zip`](https://github.com/AI4Bharat/Indic-TTS/releases/tag/v1-checkpoints-release) (1.5 GB), install `coqui-tts`, `torch`, `torchaudio`, `torchcodec` and `transformers<5` in a Python 3.11 environment, and run `npm run voice:parts -- path/to/python path/to/ta`. Only new parts are recorded.


## Send tickets on WhatsApp

Every booking, by hand or by voice, asks for a WhatsApp number. After the booking, the ticket page offers the PDF in two ways:

| | One tap (works now, free) | Automatic (needs Meta's keys) |
| --- | --- | --- |
| What happens | **Send on WhatsApp** opens the chat with that number. The message and a private link to the PDF are already typed, and you tap send | VOYRA sends the PDF file itself, just after the booking |
| Sender | Your own WhatsApp | The WhatsApp Business number |
| Cost | Free | Meta charges for each message. Its test number is meant for development and reaches only a few numbers that you verify first |

**Download PDF** is always there, and most phones also show **Share PDF file**, which hands the real file to WhatsApp.

WhatsApp does not let a website send a file by itself without Meta's official service. Libraries that automate WhatsApp Web break its rules and can get a number banned, so VOYRA does not use them.

To turn on automatic sending:

1. At [developers.facebook.com](https://developers.facebook.com), create an app and add **WhatsApp**. Meta gives you a test number.
2. On the app's WhatsApp **API Setup** page, add the numbers that may receive tickets, and verify each with the code it gets.
3. In **WhatsApp Manager > Message templates**, create a template:
   - Category **Utility**, name `voyra_ticket`, language **English**
   - Header: **Media > Document**
   - Body:

     ```text
     Hello {{1}}, your VOYRA demo ticket is ready.
     Trip or show: {{2}}
     When: {{3}}
     Booking ID: {{4}}
     This is a college project demo. It is not valid for travel or entry.
     ```

   Wait until its status is **Active**. If its language code is not `en`, set `WHATSAPP_TEMPLATE_LANGUAGE` to match, for example `en_US`.
4. Create a permanent token with a **System User** in Meta Business settings, with the `whatsapp_business_messaging` permission. The token on the API Setup page stops working after a short time.
5. Add these to `.env.local`, or in Vercel under **Settings > Environment Variables**, then restart or redeploy:

   ```text
   WHATSAPP_ACCESS_TOKEN=your-token
   WHATSAPP_PHONE_NUMBER_ID=the ID under the test number, not the phone number
   WHATSAPP_TEMPLATE=voyra_ticket
   ```

Meta changes its pages and prices often, so read the current [pricing page](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) before you add a payment method. Automatic sending was tested with a pretend WhatsApp server, not with Meta's.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the site for development |
| `npm run build`, then `npm start` | Build and run the production site |
| `npm run typecheck` | Check the types |
| `npm run lint` | Check the code style |
| `npm test` | Rule tests and database tests |
| `npm run test:unit` | Rule tests only, no database needed |
| `npm run test:db` | Database tests, including the seat race |
| `npm run test:e2e` | Real browser tests. Run `npm run build` first, and `npx playwright install chromium` once |
| `npm run demo:refresh` | Add missing days of demo data, keep bookings |
| `npm run demo:reset` | **Delete all bookings** and start again |
| `npm run db:start`, `npm run db:stop` | Start or stop local Supabase |
| `npm run db:types` | Rebuild the TypeScript types from the local database |

The database and browser tests create and remove their own test users. Run them against a local or practice project, not one with data you care about.

## Architecture

```text
 Browser
 ┌───────────────────────────────────────────────────────────┐
 │ Pages and components (app/, components/)                  │
 │ Voyra panel (components/voyra/)                           │
 │   microphone, speech and states (lib/voice/)              │
 │ Shared booking store (lib/store/)                         │
 │   search, selection, seats, passengers, step              │
 └──────┬─────────────────────────────────┬──────────────────┘
        │ seat numbers and names only,    │ your words and the
        │ never prices or user IDs        │ booking so far
 Server (Next.js)
 ┌──────▼───────────────────────┐ ┌────────▼──────────────────┐
 │ Pages and server actions     │ │ /api/voyra (lib/agent/)   │      Google
 │ (app/, app/actions/)         │ │ Gemini or Demo Mode picks ├────► Gemini
 │ check every input with Zod   │ │ tools, each input checked │      (live mode)
 ├──────────────────────────────┴─┴───────────────────────────┤
 │ Services (lib/services/): the same ones for both           │
 │   searchBuses, holdSeats, prepareBooking ...               │
 │   confirmBooking: only the app calls it, never the AI      │
 ├────────────────────────────────────────────────────────────┤
 │ Rules with no database (lib/domain/)                       │
 │   prices, refunds, ride comparison, time                   │
 └──────────────┬─────────────────────────────────────────────┘
                │ secret key for writes, user session for reads
 Supabase
 ┌──────────────▼────────────────────────────────────────────┐
 │ Auth: email and password                                  │
 │ Postgres: tables, unique seat rule, row level security    │
 │ Functions: hold_seats, confirm_booking,                   │
 │            confirm_cancellation (each one transaction)    │
 └───────────────────────────────────────────────────────────┘
```

| Folder | Holds |
| --- | --- |
| `app/` | Pages, server actions, fonts, global styles |
| `components/` | What you see. No booking rules |
| `lib/services/` | The booking service functions |
| `lib/agent/` | Voyra's tools, rules, Gemini client and Demo Mode |
| `lib/voice/` | Speech recognition, speech output and the listening cycle |
| `lib/tickets/` | The PDF ticket and its private link |
| `lib/domain/` | Pure rules, easy to test |
| `lib/store/` | The shared booking store |
| `supabase/migrations/` | Tables, functions, security policies |
| `scripts/` | Demo data |
| `tests/` | Unit, database and browser tests |

## How Voyra works

1. **Listen.** The browser turns speech into text and shows it live. After 1.2 seconds of silence the text is sent, or 3.5 seconds if you are in the middle of a phone number. The microphone is off while Voyra speaks.
2. **Think.** `/api/voyra` gives the text, the booking so far and the current time in India to Gemini, with a list of tools. Gemini chooses tools such as `searchBuses`, and the server checks every input and runs the same services as the website. Up to 6 tool calls are allowed per turn.
3. **Act.** The answer carries screen actions, such as "open this page" or "select these seats". They change the same booking store that your clicks change.
4. **Check.** Before a reply is shown, the server compares its prices, times and booking IDs with the tool results. A made-up number is not shown.
5. **Confirm.** The app writes the final read-back itself. Only a clear yes in your next message, or a tap on Confirm, makes the app call the confirm service. "No", silence or anything unclear books nothing.
6. **Speak.** `lib/agent/pronounce.ts` turns the reply into words that a voice can say. In Tamil, "₹790" becomes "எழுநூத்தி தொண்ணூறு ரூபாய்" and "Madurai" becomes "மதுரை". Then the Gemini voice or the device voice reads it.

| State | Headlight beam |
| --- | --- |
| Listening | Follows your voice on a computer, simple animation on a phone |
| Thinking | Sweeps |
| Speaking | Pulses |
| Paused | Off |

## How a seat stays yours

1. **Hold.** You pick seats and press Hold. `hold_seats` writes one row per seat in `seat_claims`, for 5 minutes.
2. **Only one winner.** A unique rule on trip and seat number means Postgres refuses a second row for the same seat, even if two requests arrive together. If one seat of a group is gone, none of the group is held.
3. **Prepare.** `prepareBooking` reads the seats and prices from the database, adds the fee, and returns the summary with a one-time token. The database stores only a hash of the token.
4. **Confirm.** `confirm_booking` locks the token, checks the time, and turns the hold into a booking in one transaction. Sending the same token again returns the same booking, so a double click cannot book twice.
5. **Expire.** The database compares times itself. An expired hold is ignored and replaced, whatever the browser clock says.

Cancellation uses the same two steps: prepare shows the refund, confirm does it and frees the seats.

| Rule | Value |
| --- | --- |
| Seats per booking | Up to 6 |
| Hold and confirmation token | 5 minutes |
| Booking fee | 4% of the ticket price, at most ₹120 |
| Refund, 24 hours or more before | 90% |
| Refund, 4 to 24 hours before | 60% |
| Refund, less than 4 hours before | 25% |
| Demo ride, before pickup | 100% |
| Time zone | Asia/Kolkata |

## Security

- The browser never talks to the database. Keys stay on the server, and no variable uses the `NEXT_PUBLIC_` prefix.
- Server actions accept IDs, seat numbers and names. Prices come from the database, and the user comes from the login session.
- Row level security lets a user read only their own bookings. Nobody can write to tables with the publishable key: writes go through database functions that only the server can run.
- Guests are recognised by a random `httpOnly` cookie, so holds work before login.
- Errors are typed, with friendly messages. Raw errors go to the server log only.
- The Gemini key stays on the server. The AI has no tool that can confirm a booking or a cancellation.
- The app picks the WhatsApp number out of your words before they go to Gemini, so the AI gets "[phone number]" instead. The online voice gets only the last four digits. The number is stored with your booking, never written to the log, and not printed on the PDF.
- The PDF link in a WhatsApp message is signed by the server and stops working 24 hours after the trip. Anyone you forward it to can open the ticket, like a paper ticket.
- At most 10 tickets a day go to one number or from one account, and each booking is sent once, so VOYRA cannot be used to flood a phone.
- Voyra never asks for passwords, OTPs or payment details, and opens the login page when an account is needed.
- `/api/voyra` accepts requests from this site only, limits their size, and allows 30 AI turns a minute from one address.
- Checkout is labelled "Demo payment" and has no field for a card, UPI ID or bank account.

## Test the real microphone

The automatic tests use a pretend microphone, so do this once in **Chrome on a computer** and once in **Chrome on Android**. The microphone needs `http://localhost` or an `https://` address. It will not work on a phone that opens `http://192.168...`, so use your Vercel address there.

**Start**

- [ ] Tap **Talk to Voyra**. Chrome asks for the microphone. Allow it. The panel says **Listening**.
- [ ] Say "I need a bus". The words appear while you speak.
- [ ] Stop talking. After about a second the panel says **Thinking**, then **Speaking**, and you hear the reply.
- [ ] When the reply ends it says **Listening** again, without a tap, and Voyra does not answer its own voice.
- [ ] Tap the microphone while Voyra speaks. It stops at once and listens.
- [ ] Tap the microphone while it listens. It says **Paused**. Tap again to go on.
- [ ] Say nothing for 60 seconds. The session ends.

**Language**

- [ ] With **English** selected, say "Naalaiku night Chennai la irunthu Madurai ku rendu sleeper ticket book pannu".
- [ ] Switch to **தமிழ்** and say "நாளைக்கு மதுரைக்கு பஸ் வேணும்".
- [ ] With தமிழ் chosen, every reply is in Tamil. Prices, times and seats are in Tamil words, and nothing is spelled out in English. It stays in Tamil without a key and after the free limit.
- [ ] Say "திரும்ப சொல்லுங்க". Voyra says the last reply again.
- [ ] Say a WhatsApp number with a short pause in the middle. Voyra waits for the other half.

**The six conversations**

- [ ] "Naalaiku night Chennai la irunthu Madurai ku rendu sleeper ticket book pannu". Finish with "aama".
- [ ] "Innaiku evening Coimbatore la oru padam, moonu ticket, middle row".
- [ ] "Ippo T Nagar la irunthu Guindy ku bike venum, entha app best?"
- [ ] After seats are selected, say "change the date to day after tomorrow". New results open.
- [ ] At "Shall I book it?" say "no". **My bookings** has nothing new.
- [ ] "Cancel my latest booking", then "yes". The ticket says Cancelled.

**When things go wrong**

- [ ] Block the microphone from the lock icon and tap again. A message explains it, and typing still works.
- [ ] Turn off the internet and speak. A message explains it, and the booking so far is still there.
- [ ] Open the site in Firefox. It offers typing.

Repeat the six conversations with your Gemini key set. The **Demo Mode** label must be gone.

## 3-minute demo script

**Before:** run `npm run demo:refresh`, create an account and stay logged in. Use Chrome, close noisy tabs, and test the microphone in the room. If the internet is weak, remove the Gemini key and present in Demo Mode, or type the same sentences.

| Time | Do | Say |
| --- | --- | --- |
| 0:00 | Open the home page. Click Bus, Movies, Bike | "One place for three kinds of booking, by hand or by voice. This is demo data, and no money moves." |
| 0:15 | Tap **Talk to Voyra**: "Naalaiku night Chennai la irunthu Madurai ku rendu sleeper ticket book pannu" | "I gave the route, day, time, seat type and number in one Tanglish sentence. It asks only for what is missing." |
| 0:40 | "First one" | "The seats light up. Voice and clicks change the same booking store." |
| 0:55 | "Priya 24 female, Arun 26 male", then your WhatsApp number | "Now it reads everything back. The app writes this summary, not the AI." |
| 1:15 | "No" | "Nothing is booked. The AI has no confirm tool." |
| 1:25 | "Ippo T Nagar la irunthu Guindy ku bike venum, entha app best?" then "aama" and your number | "It compares four apps, gives a reason, and says the fare is an estimate." |
| 1:45 | "Aama" at the read-back. The ticket prints | "A clear yes lets the app confirm. The PDF ticket is ready for WhatsApp." |
| 2:00 | Close Voyra. Open one bus in two windows, the second in private mode. Hold the same seat in both | "The second is refused. A unique rule in Postgres decides, not the browser." |
| 2:30 | Talk to Voyra: "Cancel my latest booking", then "yes" | "The refund is worked out on the server and read out first." |
| 2:45 | Show the architecture diagram | "The pages and the voice agent use the same services, so both follow the same rules." |

## 12 likely viva questions

**1. How does the voice agent work, from speech to ticket?**
The browser's speech recognition turns speech into text. Our server sends the text to Gemini with a list of tools. Gemini chooses a tool, our server checks the input and runs the same service the website uses, and Gemini turns the result into a short reply. Our code turns numbers and names into spoken words, and Gemini's voice or the browser says them. Seats and pages change through the shared booking store.

**2. What is function calling? Does the AI touch the database?**
We describe our functions to the model, and it answers with the name of one and its inputs. It cannot run anything. Our server checks the inputs with Zod, runs the service and sends back the result.

**3. What if the AI invents a bus, a price or a booking?**
It may use only tool results. Before a reply is shown, the server checks that its prices, times and booking IDs came from a tool or from the booking so far, and stops replies that claim something is booked when it is not. The final summary is written by our code.

**4. Can the AI book something by mistake?**
No tool lets it confirm. The app calls `confirmBooking` only after the read-back, and only when the next message is a clear yes or you tap Confirm. Anything else books nothing. The token also lasts only 5 minutes.

**5. How do you stop two people booking the same seat?**
`seat_claims` has a unique index on trip and seat number. Both requests try to insert a row and Postgres accepts only one. A check in our code alone would fail, because both users could pass the check before either one saved. A test sends 20 requests at once for one seat and expects exactly one winner.

**6. What is a transaction, and what does idempotent mean here?**
A transaction is a group of changes that all happen or none do. `confirm_booking` creates the booking, saves the passengers, marks the seats and uses up the token in one transaction. Idempotent means that doing it twice has the same result as once: a second click with the same token returns the same booking.

**7. Why calculate the price on the server, and what is row level security?**
Anyone can change what their browser sends, so it sends seat numbers only and the server reads the prices. Row level security is a set of rules inside Postgres about which rows each user can see. Even if our code forgot a filter, another person's booking would not be returned.

**8. Why is there a separate services layer?**
Booking rules live in one place. Pages and the voice agent both call it, so they cannot disagree. That is how we added Phase 2 without rebuilding the pages.

**9. What happens if Gemini is busy, or the browser has no speech recognition?**
The server asks a second Gemini model once. If that is busy too, Voyra's own rules answer that sentence and the panel says so, so the booking can still be finished by voice. A busy model is left alone for a minute. Without speech recognition, the text box uses the same agent.

**10. How did you test it?**
Unit tests cover prices, refunds, yes and no answers, Tamil, Tanglish and the listening cycle. Database tests cover races, expiry, privacy, the six conversations and four conversations in Tamil. A pretend Gemini server tests rate limits and invented prices. Browser tests complete bookings by hand and through Voyra's text box, with a pretend microphone, on desktop and on a 360px phone. The real microphone is checked by hand with the checklist above.

**11. How does the PDF ticket reach WhatsApp?**
The server draws the PDF with PDFKit from the saved booking, never from what the browser sends. With Meta's keys, it uploads the file to the WhatsApp Cloud API and sends an approved template message. This runs after the booking is answered, so a WhatsApp problem can never lose a booking. Without keys, a button opens WhatsApp with a signed link to the PDF.

**12. How do you stop a ticket being sent twice, or opened by a stranger?**
Each booking has one row in `ticket_deliveries`, and only the request that claims the row may send. The PDF link carries an HMAC signature made with a secret that only the server has, so nobody can build a link from a booking ID.

## Put it online

The production build on Vercel creates the tables and the demo data itself, so you do not run any SQL by hand.

1. At [vercel.com](https://vercel.com), import this repository, or open the project if it already exists. A deployment without a database stops with a clear message instead of publishing a broken site.
2. In the project, open **Storage** and create a **Supabase** database on the free plan. Choose the **Mumbai** region, and connect it to this project for **Production**. Vercel adds the keys for you. Use a **new** database, not one that belongs to another project.
3. In Supabase (**Open in Supabase** on the same page), open **Authentication > Sign In / Providers** and turn off **Confirm email** under **User Signups**. Leave the **Email** provider on. Otherwise new visitors cannot finish signing up.
4. Under **Authentication > URL Configuration**, set the Site URL to your Vercel address.
5. In Vercel, open **Deployments** and redeploy to production.
6. For the AI, add `GEMINI_API_KEY` under **Settings > Environment Variables** and redeploy. Without it, Voyra runs in Demo Mode.

Every production deployment also adds missing days of demo data and keeps bookings. **Redeploy on the morning of your demo.**

If you use a Supabase project that was not added through Vercel, add the variables from `.env.example` yourself and run the four SQL files first, as in option A above.

## Known limits

- Demo data covers 14 days. Without `demo:refresh` or a new deployment, later dates are empty.
- Distances, fares, wait times and landmark positions are approximate. Traffic is not live.
- Provider buttons open each company's home page, because no public link fills in a trip for all four.
- A guest who keeps clearing cookies could hold many seats for 5 minutes each. A real product would add rate limits.
- Speech recognition depends on the browser. Chrome and Edge work best, and Chrome sends your voice to Google to turn it into text. Names and places can be misheard, so read the summary before you say yes.
- The live Gemini voice has a small free limit for each day. After that, Tamil answers are joined from recorded parts, which sounds a little less smooth, and English answers use the device's own voice.
- Demo Mode understands common ways to ask for a booking, not free conversation.
- The limit on AI turns is kept in memory, so on Vercel each server copy counts separately. It slows misuse but does not fully stop it.
- Reloading the page clears the conversation. The booking stays in that tab.
- "Sent" means that WhatsApp accepted the message. VOYRA does not track whether the phone received or opened it.
- The number is not verified with a code, so check it in the summary before you pay.
- There is no password reset, and changing a booking means cancelling it and booking again.
- QR codes contain the booking ID for show. There is no scanner app.
- Supabase may pause free projects that are not used for a while. Open the dashboard the day before your demo.

## If something goes wrong

| You see | Try |
| --- | --- |
| "Missing or invalid environment variables" in the terminal | Fill in every value in `.env.local`, then restart |
| No buses or films | Run `npm run demo:refresh`, or redeploy if the site is on Vercel |
| "Could not find the function" in the terminal | Run the four SQL files again, in order, in a new project |
| The **Demo Mode** label stays after you add a key | Check the name `GEMINI_API_KEY` in `.env.local`, then restart |
| The panel says Google's AI is busy | Google is overloaded or your free quota is used up. Carry on: Voyra's own rules answer until the AI is back |
| Voyra always fails with a key | Check the key and the model name in AI Studio |
| The voice sounds robotic, or Tamil is not spoken | Choose தமிழ் in the panel. For the live voice, add a Gemini key. If you have a key, look for `[gemini voice]` in the server log: 429 means that the free quota is used up |
| The microphone does nothing | Use Chrome, `localhost` or `https`, and allow the microphone |
| Sign up asks you to check your email, but nothing arrives | Turn off **Confirm email** (step 4 of option A) |
| "Not sent" on the ticket page | The reason is in the server log after `[whatsapp]`. 190: the token has expired. 131030: add the number to the test list. 132001: the template name or language does not match, or it is not approved |
| Port 3000 is busy | `npm run dev -- -p 3001`, and set `SITE_URL` to match |

## Credits

Tamil parts in `public/voice/parts`: made with the Tamil voice of [Indic-TTS](https://github.com/AI4Bharat/Indic-TTS) by AI4Bharat, under the MIT Licence.

Typeface: [Anek Tamil](https://github.com/EkType/Anek), under the SIL Open Font Licence (`app/fonts/`). Film titles, posters, theatres and bus operators are invented for this project. Rapido, Uber, Ola and Namma Yatri are trademarks of their owners and are not connected with VOYRA.
