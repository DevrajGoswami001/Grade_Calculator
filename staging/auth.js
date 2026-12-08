
(() => {
  "use strict";

  const API_BASE = "https://grade-calculator-staging.dev719083.workers.dev";
  const TOKEN_KEY = "kle_staging_auth_token";

  const authSection = document.getElementById("auth-section");
  const signupPanel = document.getElementById("signup-panel");
  const loginPanel = document.getElementById("login-panel");
  const paymentSection = document.getElementById("payment-section");
  const calculatorSection = document.getElementById("calculator-section");

  const signupForm = document.getElementById("signup-form");
  const loginForm = document.getElementById("login-form");

  const signupMessage = document.getElementById("signup-message");
  const loginMessage = document.getElementById("login-message");
  const paymentMessage = document.getElementById("payment-message");

  const payButton = document.getElementById("pay-button");
  const logoutButton = document.getElementById("logout-button");

  let authToken = localStorage.getItem(TOKEN_KEY);
  let currentUser = null;
  let paymentInProgress = false;

  function showMessage(element, message, isError = false) {
    element.textContent = message;
    element.style.color = isError ? "#c0392b" : "inherit";
  }

  function showSignup() {
    signupPanel.hidden = false;
    loginPanel.hidden = true;
    showMessage(signupMessage, "");
    showMessage(loginMessage, "");
  }

  function showLogin() {
    signupPanel.hidden = true;
    loginPanel.hidden = false;
    showMessage(signupMessage, "");
    showMessage(loginMessage, "");
  }

  function showPayment() {
    authSection.hidden = true;
    paymentSection.hidden = false;
    calculatorSection.hidden = true;
  }

  function showCalculator() {
    authSection.hidden = true;
    paymentSection.hidden = true;
    calculatorSection.hidden = false;
  }

  function showAuthentication() {
    authSection.hidden = false;
    paymentSection.hidden = true;
    calculatorSection.hidden = true;
    showSignup();
  }

  async function apiRequest(path, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {})
    };

    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers
    });

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("Server returned an invalid response.");
    }

    if (!response.ok || data.success === false) {
      throw new Error(data.message || "Something went wrong.");
    }

    return data;
  }

  function saveToken(token) {
    authToken = token;
    localStorage.setItem(TOKEN_KEY, token);
  }

  function clearToken() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem(TOKEN_KEY);
  }

  async function loadRazorpay() {
    if (window.Razorpay) return true;

    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }

  async function refreshUser() {
    if (!authToken) {
      showAuthentication();
      return;
    }

    try {
      const data = await apiRequest("/api/me", {
        method: "GET",
        headers: {}
      });

      currentUser = data.user;

      if (currentUser.isPaid) {
        showCalculator();
      } else {
        showPayment();
      }
    } catch (error) {
      clearToken();
      showAuthentication();
      showMessage(signupMessage, error.message, true);
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;

    const button = signupForm.querySelector("button[type='submit']");
    button.disabled = true;
    showMessage(signupMessage, "Creating your account...");

    try {
      const data = await apiRequest("/api/signup", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });

      saveToken(data.token);
      currentUser = data.user;

      showPayment();
      showMessage(paymentMessage, "Account created successfully. Continue with payment.");
    } catch (error) {
      showMessage(signupMessage, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    const button = loginForm.querySelector("button[type='submit']");
    button.disabled = true;
    showMessage(loginMessage, "Logging in...");

    try {
      const data = await apiRequest("/api/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });

      saveToken(data.token);
      currentUser = data.user;

      if (currentUser.isPaid) {
        showCalculator();
      } else {
        showPayment();
        showMessage(paymentMessage, "Login successful. Complete payment to unlock access.");
      }
    } catch (error) {
      showMessage(loginMessage, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById("show-login").addEventListener("click", showLogin);
  document.getElementById("show-signup").addEventListener("click", showSignup);

  payButton.addEventListener("click", async () => {
    if (paymentInProgress) return;

    paymentInProgress = true;
    payButton.disabled = true;
    showMessage(paymentMessage, "Preparing secure payment...");

    try {
      const loaded = await loadRazorpay();

      if (!loaded) {
        throw new Error("Could not load Razorpay Checkout. Please try again.");
      }

      const order = await apiRequest("/api/create-order", {
        method: "POST",
        body: JSON.stringify({})
      });

      if (order.alreadyPaid) {
        await refreshUser();
        return;
      }

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "KLE BBA LL.B. Grade Calculator",
        description: "Lifetime access",
        order_id: order.orderId,

        handler: async (response) => {
          showMessage(paymentMessage, "Verifying payment...");

          try {
            await apiRequest("/api/verify-payment", {
              method: "POST",
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            });

            showMessage(paymentMessage, "Payment verified successfully.");
            await refreshUser();
          } catch (error) {
            showMessage(
              paymentMessage,
              `${error.message} Please log in again and retry if needed.`,
              true
            );
          }
        },

        modal: {
          ondismiss: () => {
            showMessage(paymentMessage, "Payment was not completed. You can try again.");
          }
        },

        theme: {
          color: "#176b48"
        }
      });

      checkout.on("payment.failed", (response) => {
        showMessage(
          paymentMessage,
          response.error?.description || "Payment failed. Please try again.",
          true
        );
      });

      checkout.open();
    } catch (error) {
      showMessage(paymentMessage, error.message, true);
    } finally {
      paymentInProgress = false;
      payButton.disabled = false;
    }
  });

  logoutButton.addEventListener("click", () => {
    clearToken();
    showAuthentication();
  });

  refreshUser();
})();
