import './style.css';

const state = {
  thumbnailSrc: "",
  avatarSrc: "",
  activePasteTarget: "thumbnail"
};

const $ = (selector) => document.querySelector(selector);

const refs = {
  titleInput: $("#titleInput"),
  channelInput: $("#channelInput"),
  titlePreview: $("#titlePreview"),
  channelPreview: $("#channelPreview"),
  thumbnailDrop: $("#thumbnailDrop"),
  avatarDrop: $("#avatarDrop"),
  thumbnailFrame: $("#thumbnailFrame"),
  avatarFrame: $("#avatarFrame"),
  thumbnailPlaceholder: $("#thumbnailPlaceholder"),
  avatarPlaceholder: $("#avatarPlaceholder"),
  thumbnailFileButton: $("#thumbnailFileButton"),
  avatarFileButton: $("#avatarFileButton"),
  thumbnailFileInput: $("#thumbnailFileInput"),
  avatarFileInput: $("#avatarFileInput"),
  thumbnailUrlInput: $("#thumbnailUrlInput"),
  avatarUrlInput: $("#avatarUrlInput"),
  thumbnailUrlButton: $("#thumbnailUrlButton"),
  avatarUrlButton: $("#avatarUrlButton"),
  clearThumbnail: $("#clearThumbnail"),
  clearAvatar: $("#clearAvatar"),
  exportButton: $("#exportButton"),
  status: $("#status")
};

function setStatus(message, type = "") {
  refs.status.textContent = message;
  refs.status.className = `status ${type}`.trim();
}

function updateTextPreview() {
  refs.titlePreview.textContent = refs.titleInput.value.trim() || "Título del video";
  refs.channelPreview.textContent = refs.channelInput.value.trim() || "Nombre del canal";

  const channelInitial = (refs.channelInput.value.trim()[0] || "C").toUpperCase();
  if (!state.avatarSrc) refs.avatarPlaceholder.textContent = channelInitial;
}

function selectPasteTarget(target) {
  state.activePasteTarget = target;
  refs.thumbnailDrop.classList.toggle("active", target === "thumbnail");
  refs.avatarDrop.classList.toggle("active", target === "avatar");
  setStatus(`Pegado activo: ${target === "thumbnail" ? "thumbnail" : "imagen de perfil"}.`, "ok");
}

function isImageFile(file) {
  return file && file.type.startsWith("image/");
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!isImageFile(file)) {
      reject(new Error("El archivo seleccionado no es una imagen válida."));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
}

function validateImageSource(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(src);
    img.onerror = () => reject(new Error("No se pudo cargar la imagen. Revisá la URL o el archivo."));
    img.src = src;
  });
}

async function setImage(target, src) {
  try {
    await validateImageSource(src);
    state[target + "Src"] = src;
    renderImage(target);
    setStatus(`${target === "thumbnail" ? "Thumbnail" : "Imagen de perfil"} cargada correctamente.`, "ok");
  } catch (error) {
    setStatus(error.message, "error");
  }
}

function clearImage(target) {
  state[target + "Src"] = "";
  renderImage(target);
  setStatus(`${target === "thumbnail" ? "Thumbnail" : "Imagen de perfil"} eliminada.`);
}

function renderImage(target) {
  const frame = target === "thumbnail" ? refs.thumbnailFrame : refs.avatarFrame;
  const placeholder = target === "thumbnail" ? refs.thumbnailPlaceholder : refs.avatarPlaceholder;
  const src = state[target + "Src"];

  frame.querySelectorAll("img").forEach((img) => img.remove());

  if (!src) {
    placeholder.style.display = "grid";
    if (target === "avatar") updateTextPreview();
    return;
  }

  placeholder.style.display = "none";

  const img = document.createElement("img");
  img.src = src;
  img.alt = target === "thumbnail" ? "Thumbnail del video" : "Imagen de perfil del canal";
  frame.prepend(img);
}

async function handleFiles(fileList, target) {
  const file = fileList && fileList[0];
  if (!file) return;

  try {
    const src = await readFileAsDataUrl(file);
    await setImage(target, src);
  } catch (error) {
    setStatus(error.message, "error");
  }
}

async function loadUrl(target, input) {
  const url = input.value.trim();
  if (!url) {
    setStatus("Ingresá una URL de imagen.", "error");
    return;
  }

  await setImage(target, url);
}

function setupDropZone(dropZone, target) {
  dropZone.addEventListener("click", () => selectPasteTarget(target));
  dropZone.addEventListener("focus", () => selectPasteTarget(target));

  ["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.add("dragover");
      selectPasteTarget(target);
    });
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.remove("dragover");
    });
  });

  dropZone.addEventListener("drop", (event) => {
    handleFiles(event.dataTransfer.files, target);
  });
}

function loadImageForCanvas(src) {
  return new Promise((resolve, reject) => {
    if (!src) {
      resolve(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo preparar una imagen para exportar. Si usaste una URL externa, probá descargando la imagen y cargándola como archivo."));
    img.src = src;
  });
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawCoverImage(ctx, img, x, y, width, height) {
  if (!img) return;

  const sourceRatio = img.width / img.height;
  const targetRatio = width / height;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (sourceRatio > targetRatio) {
    sw = img.height * targetRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / targetRatio;
    sy = (img.height - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, width, height);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let currentLine = "";

  words.forEach((word) => {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
      return;
    }

    if (currentLine) lines.push(currentLine);
    currentLine = word;
  });

  if (currentLine) lines.push(currentLine);

  const visibleLines = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    let last = visibleLines[visibleLines.length - 1];
    while (ctx.measureText(`${last}...`).width > maxWidth && last.length > 0) {
      last = last.slice(0, -1);
    }
    visibleLines[visibleLines.length - 1] = `${last.trim()}...`;
  }

  visibleLines.forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight);
  });
}

async function exportPreview() {
  setStatus("Preparando exportación...");

  try {
    const thumbnailImage = await loadImageForCanvas(state.thumbnailSrc);
    const avatarImage = await loadImageForCanvas(state.avatarSrc);

    const scale = 2;
    const padding = 18;

    const cardWidth = 460;
    const thumbnailHeight = Math.round(cardWidth * 9 / 16);
    const metaTop = thumbnailHeight + 12;
    const cardHeight = thumbnailHeight + 72;

    const exportWidth = cardWidth + padding * 2;
    const exportHeight = cardHeight + padding * 2;

    const canvas = document.createElement("canvas");
    canvas.width = exportWidth * scale;
    canvas.height = exportHeight * scale;

    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // Fondo general del PNG
    ctx.fillStyle = "#0f0f0f";
    ctx.fillRect(0, 0, exportWidth, exportHeight);

    // Origen interno con padding
    const originX = padding;
    const originY = padding;

    // Thumbnail
    ctx.save();
    roundedRect(ctx, originX, originY, cardWidth, thumbnailHeight, 12);
    ctx.clip();

    if (thumbnailImage) {
      drawCoverImage(ctx, thumbnailImage, originX, originY, cardWidth, thumbnailHeight);
    } else {
      ctx.fillStyle = "#202020";
      ctx.fillRect(originX, originY, cardWidth, thumbnailHeight);
      ctx.fillStyle = "#777";
      ctx.font = "700 18px Arial, Helvetica, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Cargá una imagen de thumbnail",
        originX + cardWidth / 2,
        originY + thumbnailHeight / 2
      );
      ctx.textAlign = "left";
    }
    ctx.restore();

    // Avatar
    const avatarX = originX;
    const avatarY = originY + metaTop;
    const avatarSize = 42;

    ctx.save();
    ctx.beginPath();
    ctx.arc(
      avatarX + avatarSize / 2,
      avatarY + avatarSize / 2,
      avatarSize / 2,
      0,
      Math.PI * 2
    );
    ctx.clip();

    if (avatarImage) {
      drawCoverImage(ctx, avatarImage, avatarX, avatarY, avatarSize, avatarSize);
    } else {
      ctx.fillStyle = "#2a2a2a";
      ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
      ctx.fillStyle = "#888";
      ctx.font = "700 18px Arial, Helvetica, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const initial = (refs.channelInput.value.trim()[0] || "C").toUpperCase();
      ctx.fillText(initial, avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }
    ctx.restore();

    // Textos
    const textX = originX + 54;
    const title = refs.titleInput.value.trim() || "Título del video";
    const channel = refs.channelInput.value.trim() || "Nombre del canal";

    ctx.fillStyle = "#f1f1f1";
    ctx.font = "700 16px Arial, Helvetica, sans-serif";
    ctx.textBaseline = "top";
    wrapText(ctx, title, textX, originY + metaTop + 1, cardWidth - 54, 20, 2);

    ctx.fillStyle = "#aaaaaa";
    ctx.font = "14px Arial, Helvetica, sans-serif";
    ctx.fillText(channel, textX, originY + metaTop + 47);

    const link = document.createElement("a");
    link.download = "youtube-thumbnail-preview.png";
    link.href = canvas.toDataURL("image/png");
    link.click();

    setStatus("PNG exportado correctamente.", "ok");
  } catch (error) {
    setStatus(error.message, "error");
  }
}

refs.titleInput.addEventListener("input", updateTextPreview);
refs.channelInput.addEventListener("input", updateTextPreview);

refs.thumbnailFileButton.addEventListener("click", () => refs.thumbnailFileInput.click());
refs.avatarFileButton.addEventListener("click", () => refs.avatarFileInput.click());

refs.thumbnailFileInput.addEventListener("change", (event) => handleFiles(event.target.files, "thumbnail"));
refs.avatarFileInput.addEventListener("change", (event) => handleFiles(event.target.files, "avatar"));

refs.thumbnailUrlButton.addEventListener("click", () => loadUrl("thumbnail", refs.thumbnailUrlInput));
refs.avatarUrlButton.addEventListener("click", () => loadUrl("avatar", refs.avatarUrlInput));

refs.thumbnailUrlInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") loadUrl("thumbnail", refs.thumbnailUrlInput);
});

refs.avatarUrlInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") loadUrl("avatar", refs.avatarUrlInput);
});

refs.clearThumbnail.addEventListener("click", () => clearImage("thumbnail"));
refs.clearAvatar.addEventListener("click", () => clearImage("avatar"));

document.querySelectorAll("[data-select-target]").forEach((button) => {
  button.addEventListener("click", () => selectPasteTarget(button.dataset.selectTarget));
});

setupDropZone(refs.thumbnailDrop, "thumbnail");
setupDropZone(refs.avatarDrop, "avatar");

window.addEventListener("paste", (event) => {
  const file = Array.from(event.clipboardData?.files || []).find(isImageFile);
  if (!file) return;

  event.preventDefault();
  handleFiles([file], state.activePasteTarget);
});

refs.exportButton.addEventListener("click", exportPreview);

updateTextPreview();
selectPasteTarget("thumbnail");