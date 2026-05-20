const state = {
  client: null,
  session: null,
  cards: [],
  reviewOrder: [],
  reviewIndex: 0,
  selectedImage: null,
  previewUrl: null,
};

const els = {
  storageStatus: document.querySelector("#storageStatus"),
  dueSummary: document.querySelector("#dueSummary"),
  signOutBtn: document.querySelector("#signOutBtn"),
  reviewBtn: document.querySelector("#reviewBtn"),
  authPanel: document.querySelector("#authPanel"),
  authForm: document.querySelector("#authForm"),
  emailInput: document.querySelector("#emailInput"),
  passwordInput: document.querySelector("#passwordInput"),
  signUpBtn: document.querySelector("#signUpBtn"),
  authMessage: document.querySelector("#authMessage"),
  editorPanel: document.querySelector("#editorPanel"),
  libraryPanel: document.querySelector("#libraryPanel"),
  cardForm: document.querySelector("#cardForm"),
  imageInput: document.querySelector("#imageInput"),
  cameraInput: document.querySelector("#cameraInput"),
  imagePlaceholder: document.querySelector("#imagePlaceholder"),
  imagePreview: document.querySelector("#imagePreview"),
  imageStatus: document.querySelector("#imageStatus"),
  englishInput: document.querySelector("#englishInput"),
  noteInput: document.querySelector("#noteInput"),
  addBtn: document.querySelector("#addBtn"),
  cardCount: document.querySelector("#cardCount"),
  emptyState: document.querySelector("#emptyState"),
  cardGrid: document.querySelector("#cardGrid"),
  cardTemplate: document.querySelector("#cardTemplate"),
  reviewPanel: document.querySelector("#reviewPanel"),
  reviewImage: document.querySelector("#reviewImage"),
  reviewProgress: document.querySelector("#reviewProgress"),
  closeReviewBtn: document.querySelector("#closeReviewBtn"),
  toggleAnswerBtn: document.querySelector("#toggleAnswerBtn"),
  speakBtn: document.querySelector("#speakBtn"),
  answerBox: document.querySelector("#answerBox"),
  reviewEnglish: document.querySelector("#reviewEnglish"),
  reviewNote: document.querySelector("#reviewNote"),
  prevBtn: document.querySelector("#prevBtn"),
  shuffleBtn: document.querySelector("#shuffleBtn"),
  nextBtn: document.querySelector("#nextBtn"),
};

const REVIEW_INTERVALS = [0, 1, 2, 4, 7, 15, 30, 60, 90];
const IMAGE_BUCKET = "card-images";
const IMAGE_MAX_BYTES = 350 * 1024;
const IMAGE_MAX_EDGE_STEPS = [1280, 1024, 800];
const IMAGE_QUALITY_STEPS = [0.72, 0.62, 0.52];
const supportsSpeech = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

function setStatus(message) {
  els.storageStatus.textContent = message;
}

function setAuthMessage(message) {
  els.authMessage.textContent = message;
}

function localDateKey(dateValue = new Date()) {
  const date = new Date(dateValue);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function daysSince(dateValue) {
  const today = dateFromKey(localDateKey());
  const cardDay = dateFromKey(localDateKey(dateValue));
  return Math.floor((today - cardDay) / 86400000);
}

function cardDateKey(card) {
  return card.date_key || localDateKey(card.created_at);
}

function getDueCards() {
  return state.cards.filter((card) => {
    const age = daysSince(dateFromKey(cardDateKey(card)));
    return age >= 0 && REVIEW_INTERVALS.includes(age);
  });
}

function groupCardsByDate(cards) {
  const groups = new Map();
  for (const card of cards) {
    const key = cardDateKey(card);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(card);
  }
  return [...groups.entries()].sort(([left], [right]) => right.localeCompare(left));
}

function reviewLabelForDate(dateKey) {
  const age = daysSince(dateFromKey(dateKey));
  if (age < 0) return "未来卡片";
  if (REVIEW_INTERVALS.includes(age)) return age === 0 ? "今天新学" : `今日复习：第 ${age} 天`;
  return "未到复习日";
}

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function fileExtension(file) {
  const fromName = file.name.match(/\.[a-z0-9]+$/i)?.[0];
  if (fromName) return fromName.toLowerCase();
  const fromType = file.type.split("/")[1];
  return fromType ? `.${fromType}` : ".jpg";
}

function createStoragePath(file) {
  const id = crypto.randomUUID();
  return `${localDateKey()}/${id}${fileExtension(file)}`;
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("图片压缩失败，请换一张图片试试。"));
      },
      "image/jpeg",
      quality,
    );
  });
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("图片读取失败，请换一张图片试试。"));
    };
    image.src = url;
  });
}

async function compressImage(file) {
  if (!file.type.startsWith("image/")) {
    throw new Error("请选择图片文件。");
  }

  const image = await loadImageElement(file);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  let bestBlob = null;

  for (const maxEdge of IMAGE_MAX_EDGE_STEPS) {
    const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    for (const quality of IMAGE_QUALITY_STEPS) {
      const blob = await canvasToBlob(canvas, quality);
      if (!bestBlob || blob.size < bestBlob.size) bestBlob = blob;
      if (blob.size <= IMAGE_MAX_BYTES) {
        return new File([blob], `${crypto.randomUUID()}.jpg`, { type: "image/jpeg" });
      }
    }
  }

  return new File([bestBlob], `${crypto.randomUUID()}.jpg`, { type: "image/jpeg" });
}

function publicImageUrl(path) {
  const { data } = state.client.storage.from(IMAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function updateControls() {
  const signedIn = Boolean(state.session);
  const dueCards = getDueCards();
  els.authPanel.hidden = signedIn;
  els.editorPanel.hidden = !signedIn;
  els.libraryPanel.hidden = !signedIn;
  els.signOutBtn.hidden = !signedIn;
  els.addBtn.disabled = !signedIn || !state.selectedImage;
  els.reviewBtn.disabled = !signedIn || dueCards.length === 0;
  els.cardCount.textContent = `${state.cards.length} 张`;
  els.dueSummary.textContent = `今日待复习：${dueCards.length} 张`;
  els.emptyState.hidden = state.cards.length > 0;
}

function normalizeCard(row) {
  return {
    id: row.id,
    english: row.english,
    note: row.note || "",
    image_path: row.image_path,
    image_url: publicImageUrl(row.image_path),
    date_key: row.date_key,
    created_at: row.created_at,
  };
}

async function loadCards() {
  if (!state.session) return;

  setStatus("正在读取云端卡片库...");
  const { data, error } = await state.client
    .from("cards")
    .select("id, english, note, image_path, date_key, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  state.cards = data.map(normalizeCard);
  setStatus(`已连接云端卡片库：${state.session.user.email}`);
  renderCards();
}

function currentReviewCard() {
  const cardId = state.reviewOrder[state.reviewIndex];
  return state.cards.find((card) => card.id === cardId);
}

function pickEnglishVoice() {
  if (!supportsSpeech) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang === "en-US") ||
    voices.find((voice) => voice.lang === "en-GB") ||
    voices.find((voice) => voice.lang?.startsWith("en")) ||
    null
  );
}

function speakCurrentCard() {
  const card = currentReviewCard();
  if (!supportsSpeech || !card?.english) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(card.english);
  utterance.lang = "en-US";
  utterance.rate = 0.88;
  utterance.pitch = 1;

  const voice = pickEnglishVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }

  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if (supportsSpeech) window.speechSynthesis.cancel();
}

function renderCards() {
  els.cardGrid.replaceChildren();

  for (const [dateKey, cards] of groupCardsByDate(state.cards)) {
    const group = document.createElement("section");
    group.className = "day-group";

    const heading = document.createElement("div");
    heading.className = "day-heading";

    const title = document.createElement("h3");
    title.textContent = dateKey;

    const meta = document.createElement("span");
    meta.textContent = `${cards.length} 张 · ${reviewLabelForDate(dateKey)}`;

    const grid = document.createElement("div");
    grid.className = "card-grid";

    heading.append(title, meta);
    group.append(heading, grid);

    for (const card of cards) {
      const node = els.cardTemplate.content.firstElementChild.cloneNode(true);
      const image = node.querySelector(".thumb");
      const cardTitle = node.querySelector("h3");
      const note = node.querySelector("p");
      const time = node.querySelector("time");
      const deleteBtn = node.querySelector(".delete-btn");

      image.src = card.image_url;
      image.alt = card.english;
      cardTitle.textContent = card.english;
      note.textContent = card.note || "无备注";
      time.textContent = new Date(card.created_at).toLocaleDateString();
      deleteBtn.addEventListener("click", () => deleteCard(card.id));

      grid.append(node);
    }

    els.cardGrid.append(group);
  }

  updateControls();
}

async function addCard(event) {
  event.preventDefault();
  if (!state.session || !state.selectedImage) return;

  const english = els.englishInput.value.trim();
  const note = els.noteInput.value.trim();
  if (!english) return;

  els.addBtn.disabled = true;
  els.addBtn.textContent = "保存中...";

  const imagePath = createStoragePath(state.selectedImage);
  const upload = await state.client.storage
    .from(IMAGE_BUCKET)
    .upload(imagePath, state.selectedImage, {
      cacheControl: "31536000",
      upsert: false,
    });

  if (upload.error) throw upload.error;

  const insert = await state.client
    .from("cards")
    .insert({
      english,
      note,
      image_path: imagePath,
      date_key: localDateKey(),
      created_by: state.session.user.id,
    })
    .select("id, english, note, image_path, date_key, created_at")
    .single();

  if (insert.error) {
    await state.client.storage.from(IMAGE_BUCKET).remove([imagePath]);
    throw insert.error;
  }

  state.cards.unshift(normalizeCard(insert.data));
  resetForm();
  renderCards();
}

function resetForm() {
  els.cardForm.reset();
  state.selectedImage = null;
  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  state.previewUrl = null;
  els.imagePreview.hidden = true;
  els.imagePreview.removeAttribute("src");
  els.imagePlaceholder.hidden = false;
  els.imageStatus.textContent = "图片会在本地自动压缩后再上传。";
  els.addBtn.textContent = "保存为卡片";
  updateControls();
}

async function handleImageSelection(file) {
  state.selectedImage = null;

  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  state.previewUrl = null;

  if (!file) {
    els.imagePreview.hidden = true;
    els.imagePlaceholder.hidden = false;
    els.imageStatus.textContent = "图片会在本地自动压缩后再上传。";
    return;
  }

  els.imagePreview.hidden = true;
  els.imagePlaceholder.hidden = false;
  els.imagePlaceholder.textContent = "压缩中...";
  els.imageStatus.textContent = `正在压缩原图（${formatFileSize(file.size)}）...`;
  els.addBtn.disabled = true;

  try {
    const compressed = await compressImage(file);
    state.selectedImage = compressed;
    state.previewUrl = URL.createObjectURL(compressed);
    els.imagePreview.src = state.previewUrl;
    els.imagePreview.hidden = false;
    els.imagePlaceholder.hidden = true;
    els.imagePlaceholder.textContent = "上传图片";
    els.imageStatus.textContent = `已压缩：${formatFileSize(file.size)} → ${formatFileSize(compressed.size)}，保存时会上传压缩图。`;
  } catch (error) {
    console.error(error);
    els.imagePlaceholder.textContent = "上传图片";
    els.imageStatus.textContent = error.message;
    els.imageInput.value = "";
    els.cameraInput.value = "";
  } finally {
    updateControls();
  }
}

async function deleteCard(id) {
  const card = state.cards.find((item) => item.id === id);
  if (!card) return;

  const confirmed = window.confirm(`删除这张卡片？\n\n${card.english}`);
  if (!confirmed) return;

  const removeRow = await state.client.from("cards").delete().eq("id", id);
  if (removeRow.error) throw removeRow.error;

  await state.client.storage.from(IMAGE_BUCKET).remove([card.image_path]);
  state.cards = state.cards.filter((item) => item.id !== id);
  renderCards();
}

function makeReviewOrder(cards = getDueCards()) {
  state.reviewOrder = cards.map((card) => card.id);
  state.reviewIndex = 0;
}

function shuffleReviewOrder() {
  for (let index = state.reviewOrder.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [state.reviewOrder[index], state.reviewOrder[swapIndex]] = [
      state.reviewOrder[swapIndex],
      state.reviewOrder[index],
    ];
  }
  state.reviewIndex = 0;
}

async function showReviewCard() {
  stopSpeaking();
  const card = currentReviewCard();
  if (!card) return;

  els.reviewImage.src = card.image_url;
  els.reviewImage.alt = card.english;
  els.reviewProgress.textContent = `${state.reviewIndex + 1} / ${state.reviewOrder.length}`;
  els.reviewEnglish.textContent = card.english;
  els.reviewNote.textContent = card.note || "无备注";
  els.answerBox.hidden = true;
  els.toggleAnswerBtn.textContent = "显示答案";
  els.speakBtn.disabled = !supportsSpeech;
}

async function openReview() {
  const dueCards = getDueCards();
  if (dueCards.length === 0) {
    window.alert("今天没有到期需要复习的卡片。");
    els.reviewPanel.hidden = true;
    return;
  }
  makeReviewOrder(dueCards);
  els.reviewPanel.hidden = false;
  await showReviewCard();
}

async function moveReview(step) {
  if (state.reviewOrder.length === 0) return;
  state.reviewIndex =
    (state.reviewIndex + step + state.reviewOrder.length) % state.reviewOrder.length;
  await showReviewCard();
}

async function signIn(event) {
  event.preventDefault();
  setAuthMessage("正在登录...");
  const { error } = await state.client.auth.signInWithPassword({
    email: els.emailInput.value.trim(),
    password: els.passwordInput.value,
  });

  if (error) {
    setAuthMessage(error.message);
    return;
  }

  setAuthMessage("");
}

async function signUp() {
  setAuthMessage("正在创建账号...");
  const { error } = await state.client.auth.signUp({
    email: els.emailInput.value.trim(),
    password: els.passwordInput.value,
  });

  if (error) {
    setAuthMessage(error.message);
    return;
  }

  setAuthMessage("账号已创建。如果 Supabase 开启了邮箱确认，请先去邮箱点击确认链接。");
}

async function signOut() {
  stopSpeaking();
  await state.client.auth.signOut();
}

async function handleSession(session) {
  state.session = session;
  state.cards = [];
  updateControls();

  if (!session) {
    setStatus("请登录云端卡片库");
    renderCards();
    return;
  }

  try {
    await loadCards();
  } catch (error) {
    console.error(error);
    setStatus(`读取云端失败：${error.message}`);
  }
}

function checkConfig() {
  const config = window.SUPABASE_CONFIG;
  if (!config?.url || !config?.anonKey || config.anonKey.includes("填入")) {
    setStatus("请先在 supabase-config.js 填入 Supabase anon key。");
    els.authPanel.hidden = false;
    els.authForm.hidden = true;
    return null;
  }
  return config;
}

async function init() {
  const config = checkConfig();
  if (!config) return;

  state.client = window.supabase.createClient(config.url, config.anonKey);
  els.authForm.addEventListener("submit", signIn);
  els.signUpBtn.addEventListener("click", signUp);
  els.signOutBtn.addEventListener("click", signOut);
  els.cardForm.addEventListener("submit", async (event) => {
    try {
      await addCard(event);
    } catch (error) {
      console.error(error);
      setStatus(`保存失败：${error.message}`);
      els.addBtn.textContent = "保存为卡片";
      updateControls();
    }
  });

  els.imageInput.addEventListener("change", async () => {
    const [file] = els.imageInput.files;
    await handleImageSelection(file);
    els.cameraInput.value = "";
  });

  els.cameraInput.addEventListener("change", async () => {
    const [file] = els.cameraInput.files;
    await handleImageSelection(file);
    els.imageInput.value = "";
  });

  els.reviewBtn.addEventListener("click", openReview);
  els.closeReviewBtn.addEventListener("click", () => {
    stopSpeaking();
    els.reviewPanel.hidden = true;
  });
  els.toggleAnswerBtn.addEventListener("click", () => {
    els.answerBox.hidden = !els.answerBox.hidden;
    els.toggleAnswerBtn.textContent = els.answerBox.hidden ? "显示答案" : "隐藏答案";
  });
  els.prevBtn.addEventListener("click", () => moveReview(-1));
  els.nextBtn.addEventListener("click", () => moveReview(1));
  els.speakBtn.addEventListener("click", speakCurrentCard);
  els.shuffleBtn.addEventListener("click", async () => {
    shuffleReviewOrder();
    await showReviewCard();
  });

  window.addEventListener("keydown", (event) => {
    if (els.reviewPanel.hidden) return;
    if (event.key === "Escape") els.reviewPanel.hidden = true;
    if (event.key === "ArrowLeft") moveReview(-1);
    if (event.key === "ArrowRight") moveReview(1);
    if (event.key === " ") {
      event.preventDefault();
      els.toggleAnswerBtn.click();
    }
  });

  state.client.auth.onAuthStateChange((_event, session) => {
    handleSession(session);
  });

  const { data } = await state.client.auth.getSession();
  await handleSession(data.session);

  if (!supportsSpeech) {
    els.speakBtn.disabled = true;
    els.speakBtn.title = "当前浏览器不支持本地发音";
  }
}

init();
