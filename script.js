
const firebaseConfig = {
  apiKey: "AIzaSyBWw09lL1G-9lMpT8h5_50VKOB6Mz1H-vc",
  authDomain: "unii-a8f24.firebaseapp.com",
  projectId: "unii-a8f24",
  storageBucket: "unii-a8f24.firebasestorage.app",
  messagingSenderId: "5175349051",
  appId: "1:5175349051:web:14b4dc7324593dd618f11e"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();

const ordersCollection = db.collection("uniOrders");
const memoDocument = db.collection("uniSettings").doc("shoppingMemos");

let orders = [];
let unsubscribeOrders = null;
let unsubscribeMemos = null;
let isLoadingMemos = false;


// LOGIN SCREEN

const loginScreen = document.createElement("div");
loginScreen.id = "uniLoginScreen";

loginScreen.style.cssText = `
  max-width: 400px;
  margin: 80px auto;
  padding: 25px;
  text-align: center;
`;

loginScreen.innerHTML = `
  <h1>U N I</h1>
  <p>BUSINESS MANAGEMENT</p>
  <h2>Нэвтрэх</h2>

  <input id="loginEmail" type="email"
    placeholder="И-мэйл хаяг">

  <input id="loginPassword" type="password"
    placeholder="Нууц үг">

  <button id="loginButton">Нэвтрэх</button>

  <p id="loginMessage"></p>
`;

document.body.prepend(loginScreen);

const appElements = document.querySelectorAll(
  "header.topbar, main.container"
);

function showLogin() {
  loginScreen.style.display = "block";

  appElements.forEach(element => {
    element.style.display = "none";
  });
}

function showApp() {
  loginScreen.style.display = "none";

  appElements.forEach(element => {
    element.style.display = "";
  });
}

document.getElementById("loginButton").addEventListener("click", async () => {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const message = document.getElementById("loginMessage");

  if (!email || !password) {
    message.textContent = "И-мэйл болон нууц үгээ оруулна уу.";
    return;
  }

  message.textContent = "Нэвтэрч байна...";

  try {
    await auth.signInWithEmailAndPassword(email, password);
  } catch (error) {
    message.textContent = "Нэвтрэхэд алдаа гарлаа: " + error.message;
  }
});


// SIGN OUT

const signOutButton = document.createElement("button");
signOutButton.textContent = "Гарах";

signOutButton.style.cssText = `
  position: fixed;
  top: 12px;
  right: 12px;
  z-index: 1000;
`;

document.body.appendChild(signOutButton);

signOutButton.addEventListener("click", async () => {
  await auth.signOut();
});


// NAVIGATION

const tabs = document.querySelectorAll(".tab");
const pages = document.querySelectorAll(".page");

function showPage(pageId) {
  pages.forEach(page => {
    page.style.display = page.id === pageId ? "block" : "none";
    page.classList.toggle("active", page.id === pageId);
  });

  tabs.forEach(tab => {
    tab.classList.toggle("active", tab.dataset.page === pageId);
  });
}
tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    showPage(tab.dataset.page);
  });
});


// CUSTOMER REPLY GENERATOR

const replyTemplates = {
  greeting: "Сайн байна уу? Манай дэлгүүрийг сонирхсонд баярлалаа!",
  availability: "Сайн байна уу? Таны сонирхсон барааны үлдэгдлийг шалгаад танд эргээд хариу өгье.",
  size: "Сайн байна уу? Таны хүссэн размер, өнгөний сонголтыг шалгаад танд мэдээлэл өгье.",
  price: "Сайн байна уу? Та сонирхож буй барааныхаа зураг эсвэл нэрийг явуулна уу. Үнийг нь шалгаад хариу өгье.",
  order: "Таны захиалгыг хүлээн авлаа. Баярлалаа!",
  payment: "Сайн байна уу? Төлбөрийн мэдээллийг шалгаад танд эргээд мэдэгдье.",
  shipping: "Сайн байна уу? Таны захиалгын хүргэлтийн мэдээллийг шалгаад удахгүй хариу өгье.",
  delay: "Сайн байна уу? Таны захиалгад саатал гарсанд хүлцэл өчье.",
  thanks: "Манай дэлгүүрийг сонгосонд баярлалаа!"
};

const customerMessage = document.getElementById("customerMessage");
const replyTypeSelect = document.getElementById("replyType");
const suggestedReply = document.getElementById("suggestedReply");
const replyStatus = document.getElementById("replyStatus");

document.getElementById("generateReply").addEventListener("click", () => {
  suggestedReply.value = replyTemplates[replyTypeSelect.value] || "";
  replyStatus.textContent = "Хариу бэлэн боллоо.";
});

document.getElementById("copyReply").addEventListener("click", async () => {
  if (!suggestedReply.value.trim()) {
    replyStatus.textContent = "Хуулах хариу алга.";
    return;
  }

  try {
    await navigator.clipboard.writeText(suggestedReply.value);
    replyStatus.textContent = "Хариу хуулагдлаа!";
  } catch (error) {
    suggestedReply.focus();
    suggestedReply.select();
    replyStatus.textContent = "Хариуг гараар хуулна уу.";
  }
});

document.getElementById("clearReply").addEventListener("click", () => {
  customerMessage.value = "";
  suggestedReply.value = "";
  replyStatus.textContent = "Арилгалаа.";
});

document.getElementById("markReplied").addEventListener("click", () => {
  replyStatus.textContent = "Хариу илгээсэн гэж тэмдэглэлээ.";
});


// ORDER MANAGEMENT

const orderList = document.getElementById("orderList");
const orderMessage = document.getElementById("orderMessage");

async function addOrder() {
  const customer = document.getElementById("customerName").value.trim();
  const reference = document.getElementById("customerReference").value.trim();
  const itemsText = document.getElementById("orderItems").value.trim();
  const notes = document.getElementById("orderNotes").value.trim();

  if (!customer || !itemsText) {
    orderMessage.textContent = "Харилцагчийн нэр болон бараагаа оруулна уу.";
    return;
  }

  const lines = itemsText.split("\n").filter(line => line.trim());
  const items = [];

  for (const line of lines) {
    const parts = line.split(",").map(part => part.trim());

    if (parts.length !== 4 || parts.some(part => !part)) {
      orderMessage.textContent = "Формат: Бараа, Хэмжээ, Өнгө, Тоо ширхэг";
      return;
    }

    const quantity = Number(parts[3]);

    if (!Number.isInteger(quantity) || quantity < 1) {
      orderMessage.textContent = "Тоо ширхэгийг зөв оруулна уу.";
      return;
    }

    items.push({
      product: parts[0],
      size: parts[1],
      colour: parts[2],
      quantity
    });
  }

  orderMessage.textContent = "Захиалгыг хадгалж байна...";

  try {
    await ordersCollection.add({
      customer,
      reference,
      items,
      notes,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    document.getElementById("customerName").value = "";
    document.getElementById("customerReference").value = "";
    document.getElementById("orderItems").value = "";
    document.getElementById("orderNotes").value = "";

    orderMessage.textContent = "Захиалга амжилттай нэмэгдлээ!";
  } catch (error) {
    orderMessage.textContent = "Алдаа: " + error.message;
  }
}

document.getElementById("addOrder").addEventListener("click", addOrder);


// DISPLAY AND SEARCH ORDERS

function renderOrders() {
  orderList.innerHTML = "";

  const searchTerm = document
    .getElementById("searchOrders")
    .value.toLowerCase().trim();

  const filteredOrders = orders.filter(order => {
    const itemNames = (order.items || [])
      .map(item => item.product)
      .join(" ");

    return (
      (order.customer || "").toLowerCase().includes(searchTerm) ||
      itemNames.toLowerCase().includes(searchTerm)
    );
  });

  if (filteredOrders.length === 0) {
    orderList.innerHTML = "<p class='small-note'>Захиалга олдсонгүй.</p>";
    return;
  }

  filteredOrders.forEach(order => {
    const card = document.createElement("div");
    card.className = "order-card";

    const title = document.createElement("h3");
    title.textContent = order.customer || "Нэргүй";
    card.appendChild(title);

    (order.items || []).forEach(item => {
      const line = document.createElement("p");
      line.textContent =
        `${item.product} — ${item.colour}, ${item.size} × ${item.quantity}`;
      card.appendChild(line);
    });

    if (order.reference) {
      const ref = document.createElement("p");
      ref.textContent = "Нэмэлт мэдээлэл: " + order.reference;
      card.appendChild(ref);
    }

    if (order.notes) {
      const note = document.createElement("p");
      note.textContent = "Тэмдэглэл: " + order.notes;
      card.appendChild(note);
    }

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Захиалга устгах";

    deleteButton.addEventListener("click", async () => {
      if (confirm("Энэ захиалгыг устгах уу?")) {
        try {
          await ordersCollection.doc(order.id).delete();
        } catch (error) {
          alert("Устгахад алдаа гарлаа: " + error.message);
        }
      }
    });

    card.appendChild(deleteButton);
    orderList.appendChild(card);
  });
}

document.getElementById("searchOrders")
  .addEventListener("input", renderOrders);


// DASHBOARD

function updateDashboard() {
  document.getElementById("activeCount").textContent = orders.length;
}


// SHOPPING NOTES

const memoIds = [
  "memoHat",
  "memoShirt",
  "memoBelt",
  "memoGloves",
  "memoPants",
  "memoSocks",
  "memoShoes",
  "memoBag"
];

let memoListenersAdded = false;

function startMemoSync() {
  if (unsubscribeMemos) unsubscribeMemos();

  unsubscribeMemos = memoDocument.onSnapshot(snapshot => {
    if (!snapshot.exists) return;

    const savedMemos = snapshot.data();

    isLoadingMemos = true;

    memoIds.forEach(id => {
      const memo = document.getElementById(id);

      if (memo && savedMemos[id] !== undefined) {
        memo.value = savedMemos[id];
      }
    });

    isLoadingMemos = false;
  }, error => {
    console.error("Shopping notes error:", error);
  });

  if (!memoListenersAdded) {
    memoIds.forEach(id => {
      const memo = document.getElementById(id);
      if (!memo) return;

      memo.addEventListener("input", async () => {
        if (isLoadingMemos || !auth.currentUser) return;

        try {
          await memoDocument.set({
            [id]: memo.value
          }, { merge: true });
        } catch (error) {
          console.error("Could not save shopping note:", error);
        }
      });
    });

    memoListenersAdded = true;
  }
}


// REAL-TIME ORDER SYNC

function startOrderSync() {
  if (unsubscribeOrders) unsubscribeOrders();

  unsubscribeOrders = ordersCollection
    .orderBy("createdAt", "desc")
    .onSnapshot(snapshot => {
      orders = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      renderOrders();
      updateDashboard();
    }, error => {
      orderMessage.textContent =
        "Захиалга ачаалахад алдаа гарлаа: " + error.message;
    });
}


// LOGIN STATE

auth.onAuthStateChanged(user => {
  if (user) {
    showApp();
    startOrderSync();
    startMemoSync();
    showPage("dashboard");
  } else {
    if (unsubscribeOrders) unsubscribeOrders();
    if (unsubscribeMemos) unsubscribeMemos();

    unsubscribeOrders = null;
    unsubscribeMemos = null;

    orders = [];
    orderList.innerHTML = "";
    updateDashboard();

    showLogin();
  }
});

