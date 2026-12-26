const API_BASE = "/api/v1";

let currentUser = null;
let currentOrder = null;
const logs = [];

const $ = (id) => document.getElementById(id);

function appendLog(entry) {
  logs.unshift({ time: new Date().toISOString(), ...entry });
  $("debugLogs").textContent = JSON.stringify(logs, null, 2);
}

function showMsg(elId, type, text) {
  const el = $(elId);
  el.className = `msg ${type}`;
  el.textContent = text;
}

function setBadge(elId, type, text) {
  const el = $(elId);
  el.className = `badge ${type}`;
  el.textContent = text;
}

async function apiFetch(path, { method = "GET", body, redactBody = false } = {}) {
  const opts = {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" }
  };
  if (body !== undefined) {
    opts.body = JSON.stringify(body);
  }

  let res;
  let data = {};
  try {
    res = await fetch(`${API_BASE}${path}`, opts);
    data = await res.json().catch(() => ({}));
  } catch (err) {
    appendLog({
      endpoint: `${API_BASE}${path}`,
      method,
      requestBody: redactBody ? "[REDACTED]" : body,
      status: "NETWORK_ERROR",
      error: err.message
    });
    throw err;
  }

  appendLog({
    endpoint: `${API_BASE}${path}`,
    method,
    requestBody: redactBody ? "[REDACTED]" : body,
    status: res.status,
    response: data
  });

  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }
  return data;
}

async function checkSession() {
  try {
    const res = await apiFetch("/auth/me");
    currentUser = res.data;
    setBadge("authBadge", "ok", `Logged in: ${currentUser.email}`);
    $("createOrderBtn").disabled = false;
  } catch {
    currentUser = null;
    setBadge("authBadge", "", "Not logged in");
    $("createOrderBtn").disabled = true;
  }
}

$("loginBtn").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!email || !password) {
    return showMsg("authMsg", "err", "Email and password are required.");
  }

  try {
    const res = await apiFetch("/auth/login", {
      method: "POST",
      body: { email, password },
      redactBody: true
    });
    currentUser = res.data;
    setBadge("authBadge", "ok", `Logged in: ${currentUser.email}`);
    showMsg("authMsg", "ok", res.message || "Login successful.");
    $("createOrderBtn").disabled = false;
  } catch (err) {
    setBadge("authBadge", "err", "Login failed");
    showMsg("authMsg", "err", err.message);
  }
});

$("createOrderBtn").addEventListener("click", async () => {
  const bookingId = $("bookingId").value.trim();
  if (!bookingId) {
    return showMsg("orderMsg", "err", "Please enter a Booking ID.");
  }

  try {
    const res = await apiFetch("/payment/create-order", {
      method: "POST",
      body: { bookingId }
    });
    currentOrder = res.data;
    setBadge("orderBadge", "ok", "Order ready");
    showMsg("orderMsg", "ok", res.message || "Payment order created.");
    $("orderOutput").textContent = JSON.stringify(currentOrder, null, 2);
    $("orderOutput").classList.remove("hidden");

    setBadge("checkoutBadge", "ok", "Ready to pay");
    $("payBtn").disabled = false;
  } catch (err) {
    currentOrder = null;
    $("payBtn").disabled = true;
    setBadge("orderBadge", "err", "Order failed");
    showMsg("orderMsg", "err", err.message);
  }
});

$("payBtn").addEventListener("click", () => {
  if (!currentOrder) return;
  if (typeof window.Razorpay !== "function") {
    return showMsg("checkoutMsg", "err", "Razorpay SDK failed to load.");
  }

  const options = {
    key: currentOrder.keyId,
    amount: currentOrder.amount,
    currency: currentOrder.currency,
    name: "PassEntry",
    description: `Ticket booking ${currentOrder.bookingId}`,
    order_id: currentOrder.razorpayOrderId,
    prefill: currentUser ? { name: currentUser.name, email: currentUser.email } : undefined,
    handler: async (response) => {
      try {
        const verifyRes = await apiFetch("/payment/verify", {
          method: "POST",
          body: {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          }
        });
        const d = verifyRes.data;
        $("verifyOutput").textContent = JSON.stringify(d, null, 2);
        $("verifyOutput").classList.remove("hidden");

        if (d.success) {
          setBadge("verifyBadge", "ok", "Confirmed");
          showMsg("verifyMsg", "ok", `${d.message} | Booking: ${d.bookingId} (${d.bookingStatus}) | Payment: ${response.razorpay_payment_id}`);
        } else {
          setBadge("verifyBadge", "err", d.status || "Not confirmed");
          showMsg("verifyMsg", "err", d.message || "Payment not confirmed.");
        }
      } catch (err) {
        setBadge("verifyBadge", "err", "Verification failed");
        showMsg("verifyMsg", "err", err.message);
      }
    },
    modal: {
      ondismiss: () => {
        showMsg("checkoutMsg", "err", "Checkout modal closed before completing payment.");
      }
    }
  };

  const rzp = new window.Razorpay(options);
  rzp.on("payment.failed", (resp) => {
    const desc = resp?.error?.description || "Payment failed in Razorpay Checkout.";
    setBadge("checkoutBadge", "err", "Payment failed");
    showMsg("checkoutMsg", "err", desc);
  });
  rzp.open();
});

checkSession();
