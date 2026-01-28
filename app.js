const INPUT_COUNT = 10;
const inputsContainer = document.getElementById("inputs");
const preview = document.getElementById("preview");
const generateButton = document.getElementById("generate-btn");
const downloadButton = document.getElementById("download-btn");
const formatSelect = document.getElementById("barcode-format");

const state = {
  barcodes: [],
};

const formatConfig = {
  ean13: {
    format: "EAN13",
    helper: "EAN-13 için 12 haneli kod ya da geçerli 13 haneli kontrol basamaklı kod girin.",
    validate: (value) => {
      if (/^\d{12}$/.test(value)) {
        return true;
      }
      if (!/^\d{13}$/.test(value)) {
        return false;
      }
      return isValidEan13(value);
    },
  },
  code128: {
    format: "CODE128",
    helper: "Code 128 için harf ve rakam kullanabilirsiniz.",
    validate: (value) => value.length > 0,
  },
};

function isValidEan13(value) {
  const digits = value.split("").map((digit) => Number(digit));
  const checkDigit = digits[12];
  const sum = digits.slice(0, 12).reduce((total, digit, index) => {
    const weight = index % 2 === 0 ? 1 : 3;
    return total + digit * weight;
  }, 0);
  const computed = (10 - (sum % 10)) % 10;
  return computed === checkDigit;
}

function createInputCard(index) {
  const card = document.createElement("div");
  card.className = "input-card";

  const nameLabel = document.createElement("label");
  nameLabel.textContent = `Barkod ${index + 1} Adı`;

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = "Ürün adı";
  nameInput.dataset.type = "name";

  const codeLabel = document.createElement("label");
  codeLabel.textContent = "Barkod Değeri";

  const codeInput = document.createElement("input");
  codeInput.type = "text";
  codeInput.placeholder = "123456789012";
  codeInput.dataset.type = "code";

  const helper = document.createElement("small");
  helper.className = "helper";
  helper.textContent = formatConfig[formatSelect.value].helper;

  const notice = document.createElement("div");
  notice.className = "notice";

  card.append(nameLabel, nameInput, codeLabel, codeInput, helper, notice);
  inputsContainer.appendChild(card);
}

function refreshHelpers() {
  const helpers = document.querySelectorAll(".input-card .helper");
  helpers.forEach((helper) => {
    helper.textContent = formatConfig[formatSelect.value].helper;
  });
}

function collectEntries() {
  const cards = document.querySelectorAll(".input-card");
  const config = formatConfig[formatSelect.value];
  const entries = [];
  let hasErrors = false;

  Array.from(cards).forEach((card, idx) => {
    const inputs = card.querySelectorAll("input");
    const name = inputs[0].value.trim();
    const code = inputs[1].value.trim();
    const notice = card.querySelector(".notice");

    if (!code) {
      notice.textContent = "";
      return;
    }

    if (!config.validate(code)) {
      notice.textContent = config.helper;
      hasErrors = true;
      return;
    }

    notice.textContent = "";
    entries.push({
      name: name || `Barkod ${idx + 1}`,
      code,
    });
  });

  return { entries, hasErrors };
}

function clearPreview() {
  preview.innerHTML = "";
  state.barcodes = [];
}

function renderBarcode(entry) {
  const card = document.createElement("div");
  card.className = "barcode-card";

  const title = document.createElement("div");
  title.className = "barcode-name";
  title.textContent = entry.name;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

  JsBarcode(svg, entry.code, {
    format: formatConfig[formatSelect.value].format,
    displayValue: false,
    height: 80,
    width: 2,
    margin: 10,
  });

  card.append(title, svg);
  preview.appendChild(card);

  state.barcodes.push({
    name: entry.name,
    code: entry.code,
    svg,
  });
}

function generateBarcodes() {
  clearPreview();
  const { entries, hasErrors } = collectEntries();

  entries.forEach((entry) => {
    renderBarcode(entry);
  });

  downloadButton.disabled = state.barcodes.length === 0 || hasErrors;
}

function buildEpsFromSvg(svgElement, name) {
  const original = svgElement.cloneNode(true);
  const width = parseFloat(original.getAttribute("width")) || 240;
  const height = parseFloat(original.getAttribute("height")) || 120;
  const textHeight = 24;

  const wrapper = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  wrapper.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  wrapper.setAttribute("width", width.toString());
  wrapper.setAttribute("height", (height + textHeight).toString());
  wrapper.setAttribute("viewBox", `0 0 ${width} ${height + textHeight}`);

  const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
  text.setAttribute("x", (width / 2).toString());
  text.setAttribute("y", "18");
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("font-size", "14");
  text.setAttribute("font-family", "Arial, sans-serif");
  text.textContent = name;

  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.setAttribute("transform", `translate(0 ${textHeight})`);
  Array.from(original.children).forEach((child) => {
    group.appendChild(child.cloneNode(true));
  });

  wrapper.append(text, group);

  const svgString = new XMLSerializer().serializeToString(wrapper);
  return svg2eps(svgString);
}

async function downloadEpsZip() {
  if (state.barcodes.length === 0) return;

  const zip = new JSZip();

  state.barcodes.forEach((barcode, index) => {
    const epsContent = buildEpsFromSvg(barcode.svg, barcode.name);
    const safeName = barcode.name
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-_]/g, "")
      .slice(0, 30);
    const filename = safeName ? `${safeName}.eps` : `barcode-${index + 1}.eps`;
    zip.file(filename, epsContent);
  });

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ticari-barkodlar.zip";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

for (let i = 0; i < INPUT_COUNT; i += 1) {
  createInputCard(i);
}

formatSelect.addEventListener("change", () => {
  refreshHelpers();
  clearPreview();
  downloadButton.disabled = true;
});

generateButton.addEventListener("click", generateBarcodes);

downloadButton.addEventListener("click", downloadEpsZip);

downloadButton.disabled = true;
