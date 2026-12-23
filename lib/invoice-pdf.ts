/**
 * Turns the invoice on the page into a real PDF file and downloads it.
 *
 * The invoice is drawn in a hidden frame as wide as an A4 sheet, so it always looks the same, on a phone or a big screen.
 * That picture is then cut into A4 pages, cutting between rows (the parts marked data-pdf-block) and never through one.
 * Text stays right for every language, Arabic included, because the browser draws it.
 */

const SHEET_PX = 794; // an A4 sheet is 210 mm, 794 pixels at 96 dpi
const SCALE = 2.5;
const PAGE = { w: 210, h: 297, margin: 10, footer: 6 };

async function drawInFrame(source: HTMLElement) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: "fixed", left: "-10000px", top: "0", width: `${SHEET_PX}px`, height: "1200px", border: "0" });
  document.body.appendChild(frame);

  const doc = frame.contentDocument!;
  const root = document.documentElement;
  const head = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((n) => n.outerHTML).join("");
  const loaded = new Promise<void>((resolve) => { frame.addEventListener("load", () => resolve(), { once: true }); setTimeout(resolve, 4000); });
  doc.open();
  doc.write(`<!doctype html><html lang="${root.lang}" dir="${root.dir}" class="${root.className}"><head><base href="${location.origin}/">${head}</head><body style="margin:0;background:#fff">${source.outerHTML}</body></html>`);
  doc.close();
  await loaded;

  const node = doc.body.firstElementChild as HTMLElement;
  node.style.boxShadow = "none";
  node.style.borderRadius = "0";
  node.querySelectorAll("[data-pdf-skip]").forEach((el) => el.remove());
  await doc.fonts?.ready;
  await Promise.all([...doc.images].map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = img.onerror = () => r(null); }))));
  return { frame, node };
}

export async function downloadInvoicePdf(source: HTMLElement, filename: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const { frame, node } = await drawInFrame(source);
  try {
    const canvas = await html2canvas(node, { scale: SCALE, backgroundColor: "#ffffff", useCORS: true, logging: false, windowWidth: SHEET_PX });

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const contentW = PAGE.w - PAGE.margin * 2;
    const contentH = PAGE.h - PAGE.margin * 2 - PAGE.footer;
    const mmPerPx = contentW / canvas.width;
    const pageHeightPx = Math.floor(contentH / mmPerPx);

    // Where a page may end: under each marked block, measured in the picture's pixels
    const top = node.getBoundingClientRect().top;
    const cuts = [...node.querySelectorAll("[data-pdf-block]")].map((el) => Math.round((el.getBoundingClientRect().bottom - top) * SCALE)).sort((a, b) => a - b);

    const slices: [number, number][] = [];
    for (let y = 0; y < canvas.height - 1; ) {
      let end = Math.min(y + pageHeightPx, canvas.height);
      if (end < canvas.height) {
        const fit = cuts.filter((c) => c > y + pageHeightPx * 0.35 && c <= end);
        if (fit.length) end = fit[fit.length - 1];
      }
      slices.push([y, end]);
      y = end;
    }

    slices.forEach(([from, to], i) => {
      const part = document.createElement("canvas");
      part.width = canvas.width;
      part.height = to - from;
      const ctx = part.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, part.width, part.height);
      ctx.drawImage(canvas, 0, from, canvas.width, to - from, 0, 0, canvas.width, to - from);
      if (i > 0) pdf.addPage();
      pdf.addImage(part.toDataURL("image/jpeg", 0.93), "JPEG", PAGE.margin, PAGE.margin, contentW, (to - from) * mmPerPx);
      if (slices.length > 1) {
        pdf.setFontSize(8);
        pdf.setTextColor(120);
        pdf.text(`${i + 1} / ${slices.length}`, PAGE.w / 2, PAGE.h - 6, { align: "center" });
      }
    });
    pdf.setProperties({ title: filename.replace(/\.pdf$/, ""), creator: "Voom" });
    pdf.save(filename);
  } finally {
    frame.remove();
  }
}
