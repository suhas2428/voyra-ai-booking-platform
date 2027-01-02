import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { formatInr } from "@/lib/domain/money";
import { seatCategoryLabel } from "@/lib/domain/seats";
import { formatDuration, formatFullDay, formatTime, minutesBetween } from "@/lib/domain/time";
import type { Booking, BookingKind, BookingSummary, SummarySeat } from "@/lib/domain/types";

/**
 * The ticket as a one-page PDF. It is half of an A4 sheet (A5), so the text is
 * readable on a phone without zooming and it still prints well. The page grows
 * a little when there are many passengers, so a ticket never splits in two.
 */
const WIDTH = 420;
const MIN_HEIGHT = 595;
const MARGIN = 30;
const INNER = WIDTH - MARGIN * 2;
const HEADER_HEIGHT = 62;
const SEAT_GAP = 7;
const STUB_HEIGHT = 196;
const QR_SIZE = 116;

const COLOUR = { ink: "#0b1f24", paper: "#f4efe2", line: "#b9ae95", faded: "#495c5e", amber: "#ffb627", alert: "#a32d0d", light: "#fffdf6" };
const KIND_LABEL: Record<BookingKind, string> = { bus: "Bus ticket", movie: "Movie ticket", ride: "Bike ride" };

type Doc = PDFKit.PDFDocument;
type FontName = "board" | "regular" | "bold";
type Fonts = Record<FontName, Buffer>;
interface TextStyle { font?: FontName; size?: number; colour?: string; width?: number; align?: "left" | "right" }

let fonts: Promise<Fonts> | null = null;
function loadFonts(): Promise<Fonts> {
  const read = (name: FontName) => readFile(join(process.cwd(), "assets/ticket-fonts", `${name}.ttf`));
  fonts ??= Promise.all([read("board"), read("regular"), read("bold")]).then(([board, regular, bold]) => ({ board, regular, bold }));
  return fonts;
}

/** Writes text with its top at y and returns the y just below it. */
function write(doc: Doc, text: string, x: number, y: number, style: TextStyle = {}): number {
  const { font = "regular", size = 11, colour = COLOUR.ink, width = INNER, align = "left" } = style;
  doc.font(font).fontSize(size).fillColor(colour).text(text, x, y, { width, align });
  return doc.y;
}

/** One line that gets smaller instead of wrapping, for names and titles of any length. */
function writeLine(doc: Doc, text: string, x: number, y: number, style: TextStyle & { size: number; width: number }): number {
  doc.font(style.font ?? "regular").fontSize(style.size);
  const size = Math.max(style.size * Math.min(1, (style.width - 1) / doc.widthOfString(text)), style.size * 0.55);
  doc.fontSize(size).fillColor(style.colour ?? COLOUR.ink)
    .text(text, x, y + (style.size - size) * 0.8, { width: style.width, align: style.align ?? "left", height: style.size, ellipsis: true, lineBreak: true });
  return y + style.size * 1.15;
}

function drawHeader(doc: Doc, kind: BookingKind): void {
  doc.rect(0, 0, WIDTH, HEADER_HEIGHT).fill(COLOUR.ink);
  write(doc, "voyra", MARGIN, 15, { font: "board", size: 30, colour: COLOUR.paper });
  const logoWidth = doc.font("board").fontSize(30).widthOfString("voyra");
  doc.circle(MARGIN + logoWidth + 6, 38, 4).fill(COLOUR.amber);
  write(doc, KIND_LABEL[kind], MARGIN, 24, { font: "bold", size: 13, colour: COLOUR.paper, align: "right" });
  doc.rect(0, HEADER_HEIGHT, WIDTH, 4).fill(COLOUR.amber);
}

function drawPlace(doc: Doc, place: BookingSummary["from"], x: number, top: number, width: number, align: "left" | "right"): number {
  let y = writeLine(doc, formatTime(place.time), x, top, { font: "board", size: 25, width, align });
  y = write(doc, formatFullDay(place.time), x, y + 1, { font: "bold", size: 11, width, align });
  y = write(doc, place.label, x, y + 5, { font: "bold", size: 12.5, width, align });
  return write(doc, place.detail, x, y, { size: 10.5, colour: COLOUR.faded, width, align });
}

/** The road between two stops, with the travel time above it. */
function drawRoad(doc: Doc, summary: BookingSummary, top: number): void {
  const [start, end, y] = [WIDTH / 2 - 42, WIDTH / 2 + 42, top + 15];
  doc.lineWidth(1.6).strokeColor(COLOUR.ink).dash(5, { space: 4 }).moveTo(start + 6, y).lineTo(end - 6, y).stroke().undash();
  doc.circle(start, y, 3.4).fill(COLOUR.ink);
  doc.circle(end, y, 4.2).lineWidth(2.6).fillAndStroke(COLOUR.amber, COLOUR.ink);
  const time = formatDuration(minutesBetween(summary.startsAt, summary.endsAt));
  doc.font("regular").fontSize(9.5).fillColor(COLOUR.faded).text(time, start - 10, y + 7, { width: end - start + 20, align: "center" });
}

function drawJourney(doc: Doc, summary: BookingSummary, top: number): number {
  const column = INNER / 2 - 54;
  if (!summary.to) {
    const y = drawPlace(doc, summary.from, MARGIN, top, INNER, "left");
    return write(doc, `Ends at ${formatTime(summary.endsAt)}`, MARGIN, y, { size: 10.5, colour: COLOUR.faded });
  }
  drawRoad(doc, summary, top);
  return Math.max(
    drawPlace(doc, summary.from, MARGIN, top, column, "left"),
    drawPlace(doc, summary.to, WIDTH - MARGIN - column, top, column, "right"),
  );
}

function drawRule(doc: Doc, y: number): void {
  doc.lineWidth(1.2).strokeColor(COLOUR.line).dash(1.2, { space: 3 }).moveTo(MARGIN, y).lineTo(WIDTH - MARGIN, y).stroke().undash();
}

/** Long names wrap onto a second line, because a name on a ticket should never be cut. */
function drawSeat(doc: Doc, seat: SummarySeat, y: number): number {
  const { passenger } = seat;
  writeLine(doc, seat.seatNo, MARGIN, y, { font: "board", size: 16, width: 40 });
  const type = seatCategoryLabel(seat.category);
  if (passenger) writeLine(doc, `${passenger.age}, ${passenger.gender}. ${type}`, MARGIN + 188, y + 3, { size: 10.5, colour: COLOUR.faded, width: 116 });
  writeLine(doc, formatInr(seat.priceInr), WIDTH - MARGIN - 54, y + 2, { font: "bold", size: 12, width: 54, align: "right" });
  return write(doc, passenger ? passenger.name : type, MARGIN + 46, y + 2, { font: "bold", size: 12, width: 136 }) + SEAT_GAP;
}

/** Punched holes along the tear line, like the tickets on the website. */
function drawPerforation(doc: Doc, y: number): void {
  for (let x = 7; x < WIDTH; x += 12) doc.circle(x, y, 2.6).fill(COLOUR.ink);
}

function drawQr(doc: Doc, text: string, x: number, y: number): void {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const quiet = 2;
  const unit = QR_SIZE / (modules.size + quiet * 2);
  doc.rect(x, y, QR_SIZE, QR_SIZE).fill(COLOUR.light);
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      // Slightly larger squares, so no hairline gaps appear between them on screen.
      if (modules.get(row, col)) doc.rect(x + (col + quiet) * unit, y + (row + quiet) * unit, unit + 0.15, unit + 0.15);
    }
  }
  doc.fill(COLOUR.ink);
}

function drawCancelledStamp(doc: Doc, x: number, y: number): void {
  const middle = y + QR_SIZE / 2;
  doc.save().rotate(-10, { origin: [x + QR_SIZE / 2, middle] });
  doc.lineWidth(3.5).strokeColor(COLOUR.alert).rect(x, middle - 21, QR_SIZE, 42).stroke();
  doc.font("board").fontSize(27).fillColor(COLOUR.alert).text("Cancelled", x, middle - 14, { width: QR_SIZE, align: "center" });
  doc.restore();
}

function drawPriceLine(doc: Doc, label: string, amount: number, x: number, y: number, width: number): number {
  write(doc, label, x, y, { size: 10.5, colour: COLOUR.faded, width });
  return write(doc, formatInr(amount), x, y, { size: 10.5, width, align: "right" });
}

function drawStub(doc: Doc, booking: Booking, top: number): void {
  const { summary, code } = booking;
  const x = MARGIN + QR_SIZE + 22;
  const width = WIDTH - MARGIN - x;
  // A cancelled ticket has no QR code, so it can never look usable.
  if (booking.status === "cancelled") drawCancelledStamp(doc, MARGIN, top);
  else drawQr(doc, `VOYRA DEMO TICKET ${code}`, MARGIN, top);
  let y = write(doc, "Booking ID", x, top - 3, { size: 10.5, colour: COLOUR.faded, width });
  y = writeLine(doc, code, x, y - 1, { font: "board", size: 29, width });
  if (!summary.isFareEstimated) {
    y = drawPriceLine(doc, "Tickets", summary.subtotalInr, x, y + 7, width);
    y = drawPriceLine(doc, "Booking fee", summary.feeInr, x, y + 1, width);
  }
  const ruleY = y + 5;
  doc.rect(x, ruleY, width, 1.4).fill(COLOUR.ink);
  write(doc, summary.isFareEstimated ? "Estimated fare" : "Total", x, ruleY + 10, { font: "bold", size: 11.5, width });
  write(doc, formatInr(summary.totalInr), x, ruleY + 4, { font: "board", size: 21, width, align: "right" });
}

function drawFooter(doc: Doc, booking: Booking, y: number): void {
  const issued = `Booked by ${booking.summary.bookedBy} on ${formatFullDay(booking.createdAt)}, ${formatTime(booking.createdAt)}.`;
  const next = writeLine(doc, issued, MARGIN, y, { size: 9.5, colour: COLOUR.faded, width: INNER });
  write(doc, "Demo ticket from a college project. Not valid for travel or entry. No money was taken.", MARGIN, next + 1, { size: 9.5, colour: COLOUR.faded });
}

function drawTicket(doc: Doc, booking: Booking, height: number): number {
  const { summary } = booking;
  doc.rect(0, 0, WIDTH, height).fill(COLOUR.paper);
  drawHeader(doc, booking.kind);
  let y = writeLine(doc, summary.title, MARGIN, HEADER_HEIGHT + 24, { font: "board", size: 35, width: INNER });
  y = writeLine(doc, summary.subtitle, MARGIN, y + 1, { size: 12.5, width: INNER });
  drawRule(doc, y + 12);
  y = drawJourney(doc, summary, y + 24) + 14;
  if (summary.seats.length > 0) {
    drawRule(doc, y);
    y += 12;
    for (const seat of summary.seats) {
      y = drawSeat(doc, seat, y);
    }
  }
  const contentEnd = y + 10;
  const tearY = Math.max(contentEnd, height - STUB_HEIGHT);
  drawPerforation(doc, tearY);
  drawStub(doc, booking, tearY + 22);
  drawFooter(doc, booking, tearY + 22 + QR_SIZE + 14);
  return contentEnd;
}

function newDocument(booking: Booking, { board, regular, bold }: Fonts, height: number): Doc {
  // The font is given here so PDFKit never looks for its built-in Helvetica file.
  const doc = new PDFDocument({
    size: [WIDTH, height], margin: 0, font: regular as unknown as string, lang: "en-IN", displayTitle: true,
    info: { Title: `VOYRA ticket ${booking.code}`, Author: "VOYRA", Subject: booking.summary.title, CreationDate: new Date(booking.createdAt) },
  });
  return doc.registerFont("board", board).registerFont("regular", regular).registerFont("bold", bold);
}

/** Draws once to measure, and again on a taller page if the details need it. */
export async function createTicketPdf(booking: Booking): Promise<Buffer> {
  const loaded = await loadFonts();
  let doc = newDocument(booking, loaded, MIN_HEIGHT);
  const needed = Math.ceil(drawTicket(doc, booking, MIN_HEIGHT) + STUB_HEIGHT);
  if (needed > MIN_HEIGHT) {
    doc = newDocument(booking, loaded, needed);
    drawTicket(doc, booking, needed);
  }
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  return new Promise((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

export const ticketFileName = (code: string): string => `VOYRA-ticket-${code}.pdf`;
