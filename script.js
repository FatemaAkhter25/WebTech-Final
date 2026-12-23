// Caffinity frontend. Persistent data is loaded from PHP/MySQL and changed through the JSON API.
let customerCart = [];
let customerUser = null;
const caffinityState = window.CAFFINITY_DATA || {};
let dataWriteQueue = Promise.resolve();

function readData(key, defaultValue) {
    return Object.prototype.hasOwnProperty.call(caffinityState, key) ? caffinityState[key] : defaultValue;
}

async function apiRequest(action, payload, useFormData) {
    const options = {
        method: "POST",
        headers: { "X-CSRF-Token": window.CAFFINITY_CSRF || "" }
    };
    if (useFormData) {
        options.body = payload;
    } else {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(payload || {});
    }

    const response = await fetch("api.php?action=" + encodeURIComponent(action), options);
    let result;
    try {
        result = await response.json();
    } catch (error) {
        throw new Error("The server returned an unexpected response. Check the PHP error log.");
    }
    if (!response.ok || !result.ok) {
        throw new Error(result.message || "The request could not be completed.");
    }
    if (result.csrf) window.CAFFINITY_CSRF = result.csrf;
    return result;
}

function saveData(key, value) {
    if (key.indexOf("caffinity_cart_") === 0) return Promise.resolve();
    caffinityState[key] = value;
    const snapshot = JSON.parse(JSON.stringify(value));
    dataWriteQueue = dataWriteQueue.then(async function () {
        const result = await apiRequest("save", { key: key, data: snapshot });
        caffinityState[key] = result.data;
    }).catch(function (error) {
        console.error("Caffinity save failed:", error);
        alert(error.message + " Your page will reload to restore the latest saved data.");
        window.location.reload();
    });
    return dataWriteQueue;
}

function makeId() {
    return Date.now() + Math.floor(Math.random() * 1000);
}

function escapeText(value) {
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function money(amount) {
    return "Tk " + Number(amount || 0).toFixed(0);
}

function getUsers() { return readData("caffinity_users", []); }
function getItems() { return readData("caffinity_items", []); }
function getOrders() { return readData("caffinity_orders", []); }
function getReservations() { return readData("caffinity_reservations", []); }
function getCoupons() { return readData("caffinity_coupons", []); }
function getReviews() { return readData("caffinity_reviews", []); }
function getCategories() { return readData("caffinity_categories", []); }
function getSettings() { return readData("caffinity_settings", {}); }

function setUsers(data) { return saveData("caffinity_users", data); }
function setItems(data) { return saveData("caffinity_items", data); }
function setOrders(data) { return saveData("caffinity_orders", data); }
function setReservations(data) { return saveData("caffinity_reservations", data); }
function setCoupons(data) { return saveData("caffinity_coupons", data); }
function setReviews(data) { return saveData("caffinity_reviews", data); }
function setCategories(data) { return saveData("caffinity_categories", data); }

function setMessage(id, message, isError) {
    const box = document.getElementById(id);
    if (box) {
        box.textContent = message;
        box.style.color = isError ? "#a12c2c" : "#27633a";
    }
}

function showError(id, message) {
    const box = document.getElementById(id);
    if (!box) {
        alert(message);
        return;
    }

    if (box.textContent !== "") {
        box.textContent += " ";
    }
    box.textContent += message;
    box.style.color = "#a12c2c";
}

function clearErrors(id) {
    const box = document.getElementById(id);
    if (box) {
        box.textContent = "";
    }
}

function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value) {
    return /^01[3-9][0-9]{8}$/.test(value);
}

function isValidName(value) {
    return /^[A-Za-z ]+$/.test(value) && value.length >= 3;
}

function getTodayDate() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
}

function getLocalDate(value) {
    const date = new Date(value);
    if (isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
}

function isValidUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch (error) {
        return false;
    }
}

function getCurrentUser() {
    return window.CAFFINITY_USER || null;
}

function saveCurrentUser(user) {
    window.CAFFINITY_USER = user;
}

async function logout() {
    try {
        await apiRequest("logout", {});
    } catch (error) {
        console.error(error);
    }
    window.location.href = "index.php";
}

// Login page: password verification is performed by PHP, never in browser storage.
const loginForm = document.getElementById("loginForm");
if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        clearErrors("loginMessage");

        const email = document.getElementById("loginEmail").value.trim().toLowerCase();
        const password = document.getElementById("loginPassword").value;
        let valid = true;

        if (email === "") {
            showError("loginMessage", "Email is required.");
            valid = false;
        } else if (!isValidEmail(email)) {
            showError("loginMessage", "Enter a valid email address.");
            valid = false;
        }
        if (password === "") {
            showError("loginMessage", "Password is required.");
            valid = false;
        }
        if (!valid) return;

        try {
            await apiRequest("login", { email: email, password: password, rememberEmail: document.getElementById("rememberEmail").checked });
            const table = new URLSearchParams(window.location.search).get("table");
            window.location.href = "dashboard.php" + (table ? "?table=" + encodeURIComponent(table) : "");
        } catch (error) {
            showError("loginMessage", error.message);
        }
    });

    document.getElementById("showResetButton").addEventListener("click", function () {
        document.getElementById("resetForm").hidden = !document.getElementById("resetForm").hidden;
    });

    document.getElementById("resetForm").addEventListener("submit", async function (event) {
        event.preventDefault();
        clearErrors("resetMessage");

        const email = document.getElementById("resetEmail").value.trim().toLowerCase();
        const phone = document.getElementById("resetPhone").value.trim();
        const newPassword = document.getElementById("resetNewPassword").value;
        let valid = true;

        if (email === "") {
            showError("resetMessage", "Email is required.");
            valid = false;
        } else if (!isValidEmail(email)) {
            showError("resetMessage", "Enter a valid email address.");
            valid = false;
        }
        if (phone === "") {
            showError("resetMessage", "Phone number is required.");
            valid = false;
        } else if (!isValidPhone(phone)) {
            showError("resetMessage", "Enter an 11-digit Bangladeshi mobile number starting with 013-019.");
            valid = false;
        }
        if (newPassword === "") {
            showError("resetMessage", "New password is required.");
            valid = false;
        } else if (newPassword.length < 6) {
            showError("resetMessage", "New password must be at least 6 characters.");
            valid = false;
        }
        if (!valid) return;

        try {
            const result = await apiRequest("reset-password", { email: email, phone: phone, password: newPassword });
            document.getElementById("resetForm").reset();
            setMessage("resetMessage", result.message, false);
        } catch (error) {
            showError("resetMessage", error.message);
        }
    });
}

// Customer registration page: PHP validates and hashes the password before inserting the account.
const registerForm = document.getElementById("registerForm");
if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        clearErrors("registerMessage");

        const name = document.getElementById("regName").value.trim();
        const email = document.getElementById("regEmail").value.trim().toLowerCase();
        const phone = document.getElementById("regPhone").value.trim();
        const password = document.getElementById("regPassword").value;
        let valid = true;

        if (name === "") {
            showError("registerMessage", "Name is required.");
            valid = false;
        } else if (!isValidName(name)) {
            showError("registerMessage", "Name must contain only letters and spaces and have at least 3 characters.");
            valid = false;
        }
        if (email === "") {
            showError("registerMessage", "Email is required.");
            valid = false;
        } else if (!isValidEmail(email)) {
            showError("registerMessage", "Enter a valid email address.");
            valid = false;
        }
        if (phone === "") {
            showError("registerMessage", "Phone number is required.");
            valid = false;
        } else if (!isValidPhone(phone)) {
            showError("registerMessage", "Enter an 11-digit Bangladeshi mobile number starting with 013-019.");
            valid = false;
        }
        if (password === "") {
            showError("registerMessage", "Password is required.");
            valid = false;
        } else if (password.length < 6) {
            showError("registerMessage", "Password must be at least 6 characters.");
            valid = false;
        }
        if (!valid) return;

        try {
            const result = await apiRequest("register", { name: name, email: email, phone: phone, password: password });
            registerForm.reset();
            setMessage("registerMessage", result.message, false);
        } catch (error) {
            showError("registerMessage", error.message);
        }
    });
}

// Dashboard code starts here.
const dashboard = document.getElementById("dashboardTitle");
if (dashboard) {
    let currentUser = getCurrentUser();

    if (!currentUser || !currentUser.active) {
        const table = new URLSearchParams(window.location.search).get("table");
        window.location.href = "index.php" + (table ? "?table=" + encodeURIComponent(table) : "");
    } else {
        startDashboard(currentUser);
    }
}

function startDashboard(user) {
    const titleNames = {
        customer: "Customer Dashboard",
        kitchen: "Kitchen Staff Dashboard",
        rider: "Delivery Rider Dashboard",
        admin: "Owner Dashboard"
    };

    document.getElementById("dashboardTitle").textContent = titleNames[user.role];
    document.getElementById("dashboardSubtitle").textContent = "Signed in as " + user.role.replace("admin", "owner").replace("kitchen", "kitchen staff").replace("rider", "delivery rider") + ".";
    document.getElementById("welcomeText").textContent = "Hello, " + user.name;

    document.getElementById("customerPanel").hidden = user.role !== "customer";
    document.getElementById("kitchenPanel").hidden = user.role !== "kitchen";
    document.getElementById("riderPanel").hidden = user.role !== "rider";
    document.getElementById("adminPanel").hidden = user.role !== "admin";
    document.getElementById("deleteAccountButton").hidden = user.role !== "customer";

    loadProfile(user);
    setupProfile(user);
    document.getElementById("logoutButton").addEventListener("click", logout);

    if (user.role === "customer") setupCustomer(user);
    if (user.role === "kitchen") renderKitchen();
    if (user.role === "rider") renderRider(user);
    if (user.role === "admin") setupAdmin();
}

// Common profile functions
function loadProfile(user) {
    document.getElementById("profileName").value = user.name || "";
    document.getElementById("profileEmail").value = user.email || "";
    document.getElementById("profilePhone").value = user.phone || "";
    if (user.picture) {
        const preview = document.getElementById("profilePreview");
        preview.src = user.picture;
        preview.hidden = false;
    }
}

function setupProfile(user) {
    document.getElementById("profileForm").addEventListener("submit", async function (event) {
        event.preventDefault();
        clearErrors("profileMessage");

        const name = document.getElementById("profileName").value.trim();
        const phone = document.getElementById("profilePhone").value.trim();
        let valid = true;
        if (name === "") {
            showError("profileMessage", "Name is required.");
            valid = false;
        } else if (!isValidName(name)) {
            showError("profileMessage", "Name must contain only letters and spaces and have at least 3 characters.");
            valid = false;
        }
        if (phone === "") {
            showError("profileMessage", "Phone number is required.");
            valid = false;
        } else if (!isValidPhone(phone)) {
            showError("profileMessage", "Enter an 11-digit Bangladeshi mobile number starting with 013-019.");
            valid = false;
        }
        if (!valid) return;

        const formData = new FormData();
        formData.append("name", name);
        formData.append("phone", phone);
        const file = document.getElementById("profilePicture").files[0];
        if (file) formData.append("profilePicture", file);

        try {
            const result = await apiRequest("profile-update", formData, true);
            user = result.user;
            saveCurrentUser(user);
            const users = getUsers();
            const index = users.findIndex(function (item) { return item.id === user.id; });
            if (index >= 0) users[index] = user;
            else users.push(user);
            caffinityState.caffinity_users = users;
            document.getElementById("welcomeText").textContent = "Hello, " + user.name;
            if (user.picture) {
                const preview = document.getElementById("profilePreview");
                preview.src = user.picture;
                preview.hidden = false;
            }
            setMessage("profileMessage", result.message, false);
        } catch (error) {
            showError("profileMessage", error.message);
        }
    });

    document.getElementById("passwordForm").addEventListener("submit", async function (event) {
        event.preventDefault();
        clearErrors("passwordMessage");

        const oldPassword = document.getElementById("currentPassword").value;
        const newPassword = document.getElementById("newPassword").value;
        let valid = true;
        if (oldPassword === "") {
            showError("passwordMessage", "Current password is required.");
            valid = false;
        }
        if (newPassword === "") {
            showError("passwordMessage", "New password is required.");
            valid = false;
        } else if (newPassword.length < 6) {
            showError("passwordMessage", "New password must be at least 6 characters.");
            valid = false;
        } else if (newPassword === oldPassword) {
            showError("passwordMessage", "New password must be different from the current password.");
            valid = false;
        }
        if (!valid) return;

        try {
            const result = await apiRequest("change-password", { currentPassword: oldPassword, newPassword: newPassword });
            document.getElementById("passwordForm").reset();
            setMessage("passwordMessage", result.message, false);
        } catch (error) {
            showError("passwordMessage", error.message);
        }
    });

    document.getElementById("deleteAccountButton").addEventListener("click", async function () {
        if (!confirm("Are you sure you want to deactivate your customer account?")) return;
        try {
            await apiRequest("delete-account", {});
            window.location.href = "index.php";
        } catch (error) {
            alert(error.message);
        }
    });
}

// Customer functions

function setupCustomer(user) {
    customerUser = user;
    const tableFromQr = new URLSearchParams(window.location.search).get("table");
    if (tableFromQr) {
        document.getElementById("orderType").value = "dine-in";
        document.getElementById("tableNumber").value = tableFromQr;
    }

    updateDeliveryFields();
    document.getElementById("orderType").addEventListener("change", updateDeliveryFields);
    document.getElementById("menuSearch").addEventListener("input", renderCustomerMenu);
    document.getElementById("categoryFilter").addEventListener("change", renderCustomerMenu);
    document.getElementById("checkoutForm").addEventListener("submit", placeCustomerOrder);
    document.getElementById("reservationForm").addEventListener("submit", placeReservation);
    document.getElementById("reviewForm").addEventListener("submit", submitReview);
    document.getElementById("reviewOrder").addEventListener("change", renderReviewItems);

    const settings = getSettings();
    const areaSelect = document.getElementById("deliveryArea");
    areaSelect.innerHTML = (settings.deliveryAreas || ["Dhanmondi"]).map(function (area) {
        return '<option value="' + escapeText(area) + '">' + escapeText(area) + '</option>';
    }).join("");

    const categories = getCategories();
    document.getElementById("categoryFilter").innerHTML = '<option value="all">All Categories</option>' + categories.map(function (category) {
        return '<option value="' + escapeText(category) + '">' + escapeText(category) + '</option>';
    }).join("");

    customerCart = [];
    document.getElementById("reserveDate").min = getTodayDate();
    renderCustomerMenu();
    renderCart();
    renderCustomerOrders();
    renderCustomerReservations();
}

function updateDeliveryFields() {
    const type = document.getElementById("orderType").value;
    document.getElementById("deliveryFields").hidden = type !== "delivery";
    document.getElementById("tableNumberField").hidden = type !== "dine-in";
    updateCheckoutTotal();
}

function renderCustomerMenu() {
    const search = document.getElementById("menuSearch").value.toLowerCase();
    const category = document.getElementById("categoryFilter").value;
    const items = getItems().filter(function (item) {
        const matchesText = item.name.toLowerCase().includes(search) || item.description.toLowerCase().includes(search);
        const matchesCategory = category === "all" || item.category === category;
        return matchesText && matchesCategory;
    });

    const list = document.getElementById("menuList");
    if (items.length === 0) {
        list.innerHTML = "<p>No menu items found.</p>";
        return;
    }

    list.innerHTML = items.map(function (item) {
        let photo = item.image ? '<img class="food-photo" src="' + escapeText(item.image) + '" alt="' + escapeText(item.name) + '">' : "";
        return '<div class="item-card">' + photo +
            '<h3>' + escapeText(item.name) + '</h3>' +
            '<p>' + escapeText(item.description) + '</p>' +
            '<p>' + escapeText(item.category) + '</p>' +
            '<p class="price">' + money(item.price) + '</p>' +
            (item.available ? '<button type="button" data-action="add-cart" data-id="' + item.id + '">Add to Cart</button>' : '<p>Sold Out</p>') +
            '</div>';
    }).join("");
}

function renderCart() {
    const list = document.getElementById("cartList");
    if (customerCart.length === 0) {
        list.innerHTML = "<p>Your cart is empty.</p>";
    } else {
        list.innerHTML = '<div class="table-wrap"><table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Action</th></tr>' +
            customerCart.map(function (cartItem) {
                return '<tr><td>' + escapeText(cartItem.name) + '</td><td>' + cartItem.qty + '</td><td>' + money(cartItem.price * cartItem.qty) + '</td>' +
                    '<td><button type="button" data-action="cart-minus" data-id="' + cartItem.id + '">-</button>' +
                    '<button type="button" data-action="cart-plus" data-id="' + cartItem.id + '">+</button>' +
                    '<button type="button" data-action="cart-remove" data-id="' + cartItem.id + '">Remove</button></td></tr>';
            }).join("") + '</table></div>';
    }
    // The shopping cart stays in page memory until checkout; orders are saved in MySQL.
    updateCheckoutTotal();
}

function updateCheckoutTotal() {
    const subtotal = customerCart.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
    const delivery = document.getElementById("orderType").value === "delivery" ? Number(getSettings().deliveryCharge || 0) : 0;
    document.getElementById("checkoutTotal").textContent = "Subtotal: " + money(subtotal) + " | Delivery: " + money(delivery) + " | Total before coupon: " + money(subtotal + delivery);
}

function changeCart(itemId, action) {
    const item = customerCart.find(function (cartItem) { return cartItem.id === itemId; });
    if (!item) return;
    if (action === "add") item.qty++;
    if (action === "minus") item.qty--;
    if (action === "remove" || item.qty <= 0) {
        customerCart = customerCart.filter(function (cartItem) { return cartItem.id !== itemId; });
    }
    renderCart();
}

function getValidCoupon(code) {
    if (!code) return null;
    const today = getTodayDate();
    return getCoupons().find(function (coupon) {
        return coupon.code.toUpperCase() === code.toUpperCase() && coupon.active && coupon.expiry >= today;
    }) || null;
}

async function placeCustomerOrder(event) {
    event.preventDefault();
    clearErrors("checkoutMessage");

    const type = document.getElementById("orderType").value;
    const address = document.getElementById("deliveryAddress").value.trim();
    const table = document.getElementById("tableNumber").value.trim();
    const code = document.getElementById("couponCode").value.trim();
    const coupon = getValidCoupon(code);
    let valid = true;

    if (customerCart.length === 0) {
        showError("checkoutMessage", "Please add at least one item to your cart.");
        valid = false;
    }

    if (type !== "delivery" && type !== "pickup" && type !== "dine-in") {
        showError("checkoutMessage", "Please select a valid order type.");
        valid = false;
    }

    if (type === "delivery" && address === "") {
        showError("checkoutMessage", "Please enter your delivery address.");
        valid = false;
    }

    if (type === "dine-in") {
        const tableNumber = Number(table);
        if (table === "") {
            showError("checkoutMessage", "Please enter your table number.");
            valid = false;
        } else if (!Number.isInteger(tableNumber) || tableNumber < 1) {
            showError("checkoutMessage", "Table number must be a positive whole number.");
            valid = false;
        }
    }

    if (code !== "" && !coupon) {
        showError("checkoutMessage", "Coupon is invalid or expired.");
        valid = false;
    }

    if (!valid) {
        return;
    }

    const subtotal = customerCart.reduce(function (sum, item) {
        return sum + item.price * item.qty;
    }, 0);
    const discount = coupon ? subtotal * coupon.discount / 100 : 0;
    const deliveryCharge = type === "delivery" ? Number(getSettings().deliveryCharge || 0) : 0;
    const order = {
        id: makeId(),
        customerId: customerUser.id,
        customerName: customerUser.name,
        phone: customerUser.phone,
        items: customerCart.map(function (item) {
            return { id: item.id, name: item.name, qty: item.qty, price: item.price };
        }),
        type: type,
        table: type === "dine-in" ? table : "",
        address: type === "delivery" ? address : "",
        area: type === "delivery" ? document.getElementById("deliveryArea").value : "",
        couponCode: coupon ? coupon.code : "",
        discount: discount,
        deliveryCharge: deliveryCharge,
        subtotal: subtotal,
        total: subtotal - discount + deliveryCharge,
        paymentMethod: document.getElementById("paymentMethod").value,
        status: "New",
        prepTime: 20,
        riderId: null,
        cashCollected: false,
        createdAt: new Date().toISOString()
    };

    const orders = getOrders();
    orders.push(order);
    await setOrders(orders);
    customerCart = [];
    document.getElementById("checkoutForm").reset();
    updateDeliveryFields();
    renderCart();
    renderCustomerOrders();
    setMessage("checkoutMessage", "Order placed. Your order number is " + order.id + ".", false);
}

async function placeReservation(event) {
    event.preventDefault();
    clearErrors("reservationMessage");

    const date = document.getElementById("reserveDate").value;
    const time = document.getElementById("reserveTime").value;
    const guests = Number(document.getElementById("reserveGuests").value);
    let valid = true;

    if (date === "") {
        showError("reservationMessage", "Please select a reservation date.");
        valid = false;
    } else if (date < getTodayDate()) {
        showError("reservationMessage", "Reservation date cannot be in the past.");
        valid = false;
    }

    if (time === "") {
        showError("reservationMessage", "Please select a reservation time.");
        valid = false;
    }

    if (!Number.isInteger(guests) || guests < 1 || guests > 20) {
        showError("reservationMessage", "Number of guests must be a whole number from 1 to 20.");
        valid = false;
    }

    if (!valid) {
        return;
    }

    const reservation = {
        id: makeId(),
        customerId: customerUser.id,
        customerName: customerUser.name,
        date: date,
        time: time,
        guests: guests,
        status: "Pending"
    };
    const reservations = getReservations();
    reservations.push(reservation);
    await setReservations(reservations);
    document.getElementById("reservationForm").reset();
    renderCustomerReservations();
    setMessage("reservationMessage", "Reservation request submitted.", false);
}

function renderCustomerReservations() {
    const rows = getReservations().filter(function (item) { return item.customerId === customerUser.id; });
    if (rows.length === 0) {
        document.getElementById("customerReservations").innerHTML = "<p>You have no reservations.</p>";
        return;
    }
    document.getElementById("customerReservations").innerHTML = makeTable(
        ["Date", "Time", "Guests", "Status"],
        rows.map(function (item) { return [item.date, item.time, item.guests, item.status]; })
    );
}

function renderCustomerOrders() {
    const orders = getOrders().filter(function (order) { return order.customerId === customerUser.id; }).sort(function (a, b) {
        return new Date(b.createdAt) - new Date(a.createdAt);
    });
    if (orders.length === 0) {
        document.getElementById("customerOrders").innerHTML = "<p>You have not placed any orders yet.</p>";
    } else {
        document.getElementById("customerOrders").innerHTML = '<div class="table-wrap"><table><tr><th>Order</th><th>Items</th><th>Type</th><th>Total</th><th>Status</th><th>Action</th></tr>' +
            orders.map(function (order) {
                const itemText = order.items.map(function (item) { return item.name + " x " + item.qty; }).join(", ");
                let action = "-";
                if (order.status === "Ready" && order.type !== "delivery") {
                    action = '<button type="button" data-action="confirm-received" data-id="' + order.id + '">Confirm Received</button>';
                }
                return '<tr><td>' + order.id + '</td><td>' + escapeText(itemText) + '</td><td>' + escapeText(order.type) + '</td><td>' + money(order.total) + '</td><td>' + escapeText(order.status) + (order.status === "New" || order.status === "Preparing" || order.status === "Ready" ? '<br>Est. ' + order.prepTime + ' min' : '') + '</td><td>' + action + '</td></tr>';
            }).join("") + '</table></div>';
    }

    const reviews = getReviews();
    const readyForReview = orders.filter(function (order) {
        if (order.status !== "Delivered" && order.status !== "Received") return false;
        return order.items.some(function (item) {
            return !reviews.some(function (review) { return review.orderId === order.id && review.itemId === item.id; });
        });
    });
    document.getElementById("reviewOrder").innerHTML = readyForReview.length ? readyForReview.map(function (order) {
        return '<option value="' + order.id + '">Order ' + order.id + '</option>';
    }).join("") : '<option value="">No completed order to review</option>';
    renderReviewItems();
}

function renderReviewItems() {
    const orderId = Number(document.getElementById("reviewOrder").value);
    const order = getOrders().find(function (item) { return item.id === orderId; });
    if (!order) {
        document.getElementById("reviewItem").innerHTML = '<option value="">No item available</option>';
        return;
    }
    const reviews = getReviews();
    const items = order.items.filter(function (item) {
        return !reviews.some(function (review) { return review.orderId === order.id && review.itemId === item.id; });
    });
    document.getElementById("reviewItem").innerHTML = items.length ? items.map(function (item) {
        return '<option value="' + item.id + '">' + escapeText(item.name) + '</option>';
    }).join("") : '<option value="">All items reviewed</option>';
}

async function submitReview(event) {
    event.preventDefault();
    clearErrors("reviewMessage");

    const orderId = Number(document.getElementById("reviewOrder").value);
    const itemId = Number(document.getElementById("reviewItem").value);
    const rating = Number(document.getElementById("reviewRating").value);
    const comment = document.getElementById("reviewComment").value.trim();
    const order = getOrders().find(function (item) { return item.id === orderId; });
    const menuItem = order ? order.items.find(function (item) { return item.id === itemId; }) : null;
    let valid = true;

    if (!orderId || !order || (order.status !== "Delivered" && order.status !== "Received")) {
        showError("reviewMessage", "There is no completed order available to review.");
        valid = false;
    }

    if (!menuItem) {
        showError("reviewMessage", "Please select an item to review.");
        valid = false;
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        showError("reviewMessage", "Please select a rating from 1 to 5.");
        valid = false;
    }

    if (comment === "") {
        showError("reviewMessage", "Please write a review comment.");
        valid = false;
    }

    const reviews = getReviews();
    const alreadyReviewed = reviews.some(function (review) {
        return review.orderId === orderId && review.itemId === itemId;
    });

    if (alreadyReviewed) {
        showError("reviewMessage", "You have already reviewed this item.");
        valid = false;
    }

    if (!valid) {
        return;
    }

    reviews.push({
        id: makeId(),
        orderId: orderId,
        itemId: itemId,
        itemName: menuItem.name,
        customerId: customerUser.id,
        rating: rating,
        comment: comment
    });

    await setReviews(reviews);
    document.getElementById("reviewForm").reset();
    renderCustomerOrders();
    setMessage("reviewMessage", "Thank you. Your review has been saved.", false);
}

// Kitchen staff functions
function renderKitchen() {
    renderKitchenOrders();
    renderKitchenMenu();
}

function renderKitchenOrders() {
    const orders = getOrders().filter(function (order) {
        return order.status === "New" || order.status === "Preparing" || order.status === "Ready";
    });
    if (orders.length === 0) {
        document.getElementById("kitchenOrders").innerHTML = "<p>There are no active orders.</p>";
        return;
    }
    document.getElementById("kitchenOrders").innerHTML = '<div class="table-wrap"><table><tr><th>Order</th><th>Type / Table</th><th>Items</th><th>Status</th><th>Prep. Minutes</th><th>Action</th></tr>' +
        orders.map(function (order) {
            let next = order.status === "New" ? "Preparing" : order.status === "Preparing" ? "Ready" : "";
            const items = order.items.map(function (item) { return item.name + " x " + item.qty; }).join(", ");
            return '<tr><td>' + order.id + '</td><td>' + escapeText(order.type) + (order.table ? " / Table " + escapeText(order.table) : "") + '</td><td>' + escapeText(items) + '</td><td>' + order.status + '</td>' +
                '<td><input class="small-input" type="number" min="1" id="prep-' + order.id + '" value="' + order.prepTime + '"></td><td>' +
                '<button type="button" data-action="save-prep" data-id="' + order.id + '">Save Time</button>' +
                (next ? '<button type="button" data-action="kitchen-status" data-id="' + order.id + '" data-status="' + next + '">Mark ' + next + '</button>' : 'Waiting for pickup / rider') +
                '</td></tr>';
        }).join("") + '</table></div>';
}

function renderKitchenMenu() {
    const items = getItems();
    document.getElementById("kitchenMenu").innerHTML = '<div class="table-wrap"><table><tr><th>Item</th><th>Category</th><th>Availability</th><th>Action</th></tr>' +
        items.map(function (item) {
            return '<tr><td>' + escapeText(item.name) + '</td><td>' + escapeText(item.category) + '</td><td>' + (item.available ? "Available" : "Sold Out") + '</td><td>' +
                '<button type="button" data-action="toggle-availability" data-id="' + item.id + '">' + (item.available ? "Mark Sold Out" : "Mark Available") + '</button></td></tr>';
        }).join("") + '</table></div>';
}

// Delivery rider functions
function renderRider(user) {
    const orders = getOrders();
    const assigned = orders.filter(function (order) {
        return order.riderId === user.id && (order.status !== "Delivered" || (order.paymentMethod === "Cash on Delivery" && !order.cashCollected));
    });
    const history = orders.filter(function (order) { return order.riderId === user.id && order.status === "Delivered"; });

    if (assigned.length === 0) {
        document.getElementById("riderOrders").innerHTML = "<p>You have no assigned deliveries.</p>";
    } else {
        document.getElementById("riderOrders").innerHTML = '<div class="table-wrap"><table><tr><th>Order</th><th>Customer</th><th>Phone</th><th>Address</th><th>Items</th><th>Status</th><th>Action</th></tr>' +
            assigned.map(function (order) {
                const items = order.items.map(function (item) { return item.name + " x " + item.qty; }).join(", ");
                let action = "";
                if (order.status === "Ready") action = '<button type="button" data-action="rider-status" data-id="' + order.id + '" data-status="Picked Up">Mark Picked Up</button>';
                if (order.status === "Picked Up") action = '<button type="button" data-action="rider-status" data-id="' + order.id + '" data-status="Out for Delivery">Out for Delivery</button>';
                if (order.status === "Out for Delivery") action = '<button type="button" data-action="rider-status" data-id="' + order.id + '" data-status="Delivered">Mark Delivered</button>';
                if (order.status === "Delivered" && order.paymentMethod === "Cash on Delivery" && !order.cashCollected) action = '<button type="button" data-action="cash-collected" data-id="' + order.id + '">Confirm Cash Collected</button>';
                return '<tr><td>' + order.id + '</td><td>' + escapeText(order.customerName) + '</td><td>' + escapeText(order.phone) + '</td><td>' + escapeText(order.address) + ', ' + escapeText(order.area) + '</td><td>' + escapeText(items) + '</td><td>' + escapeText(order.status) + '</td><td>' + action + '</td></tr>';
            }).join("") + '</table></div>';
    }

    const today = getTodayDate();
    const completedToday = history.filter(function (order) { return order.deliveredAt && getLocalDate(order.deliveredAt) === today; });
    const todayTotal = completedToday.reduce(function (sum, order) { return sum + order.total; }, 0);
    document.getElementById("riderHistory").innerHTML = '<p>Completed deliveries today: <strong>' + completedToday.length + '</strong></p>' +
        '<p>Today\'s delivery total: <strong>' + money(todayTotal) + '</strong></p>' +
        '<p>All completed deliveries: <strong>' + history.length + '</strong></p>' +
        (history.length ? makeTable(["Order", "Customer", "Total", "Cash Collected"], history.map(function (order) {
            return [order.id, order.customerName, money(order.total), order.cashCollected ? "Yes" : "Not applicable / not confirmed"];
        })) : "<p>No completed deliveries yet.</p>");
}

// Owner / admin functions
function setupAdmin() {
    document.getElementById("categoryForm").addEventListener("submit", addCategory);
    document.getElementById("itemForm").addEventListener("submit", addMenuItem);
    document.getElementById("staffForm").addEventListener("submit", addStaff);
    document.getElementById("couponForm").addEventListener("submit", addCoupon);
    document.getElementById("settingsForm").addEventListener("submit", saveSettings);
    loadSettingsForm();
    renderAdmin();
}

function renderAdmin() {
    renderAdminSummary();
    renderAdminMenu();
    renderStaff();
    renderCoupons();
    renderAdminReservations();
    renderRiderAssignments();
    fillAdminCategories();
    renderCategoryList();
}

function renderAdminSummary() {
    const orders = getOrders();
    const today = getTodayDate();
    const month = today.slice(0, 7);
    const todaysOrders = orders.filter(function (order) { return getLocalDate(order.createdAt) === today; });
    const monthlyOrders = orders.filter(function (order) { return getLocalDate(order.createdAt).slice(0, 7) === month; });
    const completed = orders.filter(function (order) { return order.status === "Delivered" || order.status === "Received"; });
    const pending = orders.filter(function (order) { return order.status !== "Delivered" && order.status !== "Received"; });
    const todaySales = completed.filter(function (order) { return getLocalDate(order.createdAt) === today; }).reduce(function (sum, order) { return sum + order.total; }, 0);
    const monthSales = completed.filter(function (order) { return getLocalDate(order.createdAt).slice(0, 7) === month; }).reduce(function (sum, order) { return sum + order.total; }, 0);
    const pendingReservations = getReservations().filter(function (item) { return item.status === "Pending"; }).length;

    document.getElementById("adminSummary").innerHTML =
        summaryBox("Today's Sales", money(todaySales)) +
        summaryBox("Today's Orders", todaysOrders.length) +
        summaryBox("Monthly Sales", money(monthSales)) +
        summaryBox("Pending Orders", pending.length) +
        summaryBox("Pending Reservations", pendingReservations);

    const itemCounts = {};
    completed.forEach(function (order) {
        order.items.forEach(function (item) {
            itemCounts[item.name] = (itemCounts[item.name] || 0) + item.qty;
        });
    });
    const best = Object.keys(itemCounts).sort(function (a, b) { return itemCounts[b] - itemCounts[a]; }).slice(0, 5);
    document.getElementById("bestSelling").innerHTML = best.length ? makeTable(["Item", "Sold"], best.map(function (name) { return [name, itemCounts[name]]; })) : "<p>No completed sales yet.</p>";

    const hours = {};
    orders.forEach(function (order) {
        const hour = new Date(order.createdAt).getHours();
        const label = (hour < 10 ? "0" : "") + hour + ":00";
        hours[label] = (hours[label] || 0) + 1;
    });
    const peak = Object.keys(hours).sort(function (a, b) { return hours[b] - hours[a]; }).slice(0, 3);
    document.getElementById("peakHours").innerHTML = peak.length ? makeTable(["Hour", "Orders"], peak.map(function (hour) { return [hour, hours[hour]]; })) : "<p>No order information yet.</p>";
}

function summaryBox(label, value) {
    return '<div class="summary-box"><span>' + escapeText(label) + '</span><strong>' + escapeText(value) + '</strong></div>';
}

function fillAdminCategories() {
    const select = document.getElementById("itemCategory");
    select.innerHTML = getCategories().map(function (category) {
        return '<option value="' + escapeText(category) + '">' + escapeText(category) + '</option>';
    }).join("");
}

function renderCategoryList() {
    document.getElementById("categoryList").innerHTML = makeTable(
        ["Category", "Action"],
        getCategories().map(function (category) {
            return [category, '<button type="button" data-action="category-delete" data-id="' + encodeURIComponent(category) + '">Delete</button>'];
        }), true
    );
}

async function addCategory(event) {
    event.preventDefault();
    clearErrors("categoryMessage");

    const name = document.getElementById("newCategory").value.trim();
    const categories = getCategories();
    let valid = true;

    if (name === "") {
        showError("categoryMessage", "Category name is required.");
        valid = false;
    } else if (!/^[A-Za-z0-9 ]+$/.test(name)) {
        showError("categoryMessage", "Category name can contain letters, numbers and spaces only.");
        valid = false;
    }

    if (categories.some(function (item) { return item.toLowerCase() === name.toLowerCase(); })) {
        showError("categoryMessage", "This category already exists.");
        valid = false;
    }

    if (!valid) {
        return;
    }

    categories.push(name);
    await setCategories(categories);
    document.getElementById("categoryForm").reset();
    renderAdmin();
    setMessage("categoryMessage", "Category added.", false);
}

async function addMenuItem(event) {
    event.preventDefault();
    clearErrors("itemMessage");

    const name = document.getElementById("itemName").value.trim();
    const category = document.getElementById("itemCategory").value;
    const price = Number(document.getElementById("itemPrice").value);
    const description = document.getElementById("itemDescription").value.trim();
    const image = document.getElementById("itemImage").value.trim();
    let valid = true;

    if (name === "") {
        showError("itemMessage", "Item name is required.");
        valid = false;
    }

    if (category === "") {
        showError("itemMessage", "Please select a category.");
        valid = false;
    }

    if (document.getElementById("itemPrice").value.trim() === "" || !Number.isFinite(price) || price <= 0) {
        showError("itemMessage", "Price must be a number greater than 0.");
        valid = false;
    }

    if (description === "") {
        showError("itemMessage", "Item description is required.");
        valid = false;
    }

    if (image !== "" && !isValidUrl(image)) {
        showError("itemMessage", "Photo URL must be a valid HTTP or HTTPS link.");
        valid = false;
    }

    if (!valid) {
        return;
    }

    const items = getItems();
    items.push({
        id: makeId(),
        name: name,
        category: category,
        description: description,
        price: price,
        available: true,
        image: image
    });

    await setItems(items);
    document.getElementById("itemForm").reset();
    renderAdmin();
    setMessage("itemMessage", "Menu item added.", false);
}

function renderAdminMenu() {
    const items = getItems();
    document.getElementById("adminMenu").innerHTML = makeTable(
        ["Item", "Category", "Price", "Availability", "Action"],
        items.map(function (item) {
            return [item.name + " - " + item.description, item.category, money(item.price), item.available ? "Available" : "Sold Out",
                '<button type="button" data-action="admin-edit-item" data-id="' + item.id + '">Edit</button> ' +
                '<button type="button" data-action="admin-delete-item" data-id="' + item.id + '">Delete</button>'];
        }), true
    );
}

async function addStaff(event) {
    event.preventDefault();
    clearErrors("staffMessage");

    const name = document.getElementById("staffName").value.trim();
    const email = document.getElementById("staffEmail").value.trim().toLowerCase();
    const phone = document.getElementById("staffPhone").value.trim();
    const password = document.getElementById("staffPassword").value;
    const role = document.getElementById("staffRole").value;
    const users = getUsers();
    let valid = true;

    if (name === "") {
        showError("staffMessage", "Staff name is required.");
        valid = false;
    } else if (!isValidName(name)) {
        showError("staffMessage", "Name must contain only letters and spaces and have at least 3 characters.");
        valid = false;
    }

    if (email === "") {
        showError("staffMessage", "Email is required.");
        valid = false;
    } else if (!isValidEmail(email)) {
        showError("staffMessage", "Enter a valid email address.");
        valid = false;
    }

    if (phone === "") {
        showError("staffMessage", "Phone number is required.");
        valid = false;
    } else if (!isValidPhone(phone)) {
        showError("staffMessage", "Enter an 11-digit Bangladeshi mobile number starting with 013-019.");
        valid = false;
    }

    if (password === "") {
        showError("staffMessage", "Password is required.");
        valid = false;
    } else if (password.length < 6) {
        showError("staffMessage", "Password must be at least 6 characters.");
        valid = false;
    }

    if (role !== "kitchen" && role !== "rider") {
        showError("staffMessage", "Please select a valid staff role.");
        valid = false;
    }

    if (users.some(function (user) { return user.email.toLowerCase() === email; })) {
        showError("staffMessage", "This email is already in use.");
        valid = false;
    }

    if (!valid) {
        return;
    }

    users.push({
        id: makeId(),
        name: name,
        email: email,
        phone: phone,
        password: password,
        role: role,
        active: true
    });

    await setUsers(users);
    document.getElementById("staffForm").reset();
    renderStaff();
    setMessage("staffMessage", "Staff account created.", false);
}

function renderStaff() {
    const staff = getUsers().filter(function (user) { return user.role === "kitchen" || user.role === "rider"; });
    document.getElementById("staffList").innerHTML = makeTable(
        ["Name", "Email", "Role", "Phone", "Status", "Action"],
        staff.map(function (user) {
            return [user.name, user.email, user.role, user.phone, user.active ? "Active" : "Inactive",
                '<button type="button" data-action="staff-edit" data-id="' + user.id + '">Edit</button> ' +
                '<button type="button" data-action="staff-toggle" data-id="' + user.id + '">' + (user.active ? "Deactivate" : "Activate") + '</button>'];
        }), true
    );
}

async function addCoupon(event) {
    event.preventDefault();
    clearErrors("couponMessage");

    const code = document.getElementById("newCouponCode").value.trim().toUpperCase();
    const discount = Number(document.getElementById("couponDiscount").value);
    const expiry = document.getElementById("couponExpiry").value;
    const coupons = getCoupons();
    let valid = true;

    if (code === "") {
        showError("couponMessage", "Coupon code is required.");
        valid = false;
    } else if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
        showError("couponMessage", "Coupon code must be 3 to 20 characters and contain only letters, numbers, _ or -.");
        valid = false;
    }

    if (document.getElementById("couponDiscount").value.trim() === "" || !Number.isInteger(discount) || discount < 1 || discount > 90) {
        showError("couponMessage", "Discount must be a whole number from 1 to 90.");
        valid = false;
    }

    if (expiry === "") {
        showError("couponMessage", "Please select an expiry date.");
        valid = false;
    } else if (expiry < getTodayDate()) {
        showError("couponMessage", "Coupon expiry date cannot be in the past.");
        valid = false;
    }

    if (coupons.some(function (coupon) { return coupon.code === code; })) {
        showError("couponMessage", "This coupon code already exists.");
        valid = false;
    }

    if (!valid) {
        return;
    }

    coupons.push({
        id: makeId(),
        code: code,
        discount: discount,
        expiry: expiry,
        active: true
    });

    await setCoupons(coupons);
    document.getElementById("couponForm").reset();
    renderCoupons();
    setMessage("couponMessage", "Coupon created.", false);
}

function renderCoupons() {
    document.getElementById("couponList").innerHTML = makeTable(
        ["Code", "Discount", "Expiry", "Status", "Action"],
        getCoupons().map(function (coupon) {
            return [coupon.code, coupon.discount + "%", coupon.expiry, coupon.active ? "Active" : "Inactive",
                '<button type="button" data-action="coupon-toggle" data-id="' + coupon.id + '">' + (coupon.active ? "Deactivate" : "Activate") + '</button>'];
        }), true
    );
}

function renderAdminReservations() {
    const reservations = getReservations();
    if (reservations.length === 0) {
        document.getElementById("adminReservations").innerHTML = "<p>No reservation requests.</p>";
        return;
    }
    document.getElementById("adminReservations").innerHTML = '<div class="table-wrap"><table><tr><th>Customer</th><th>Date</th><th>Time</th><th>Guests</th><th>Status</th><th>Action</th></tr>' +
        reservations.map(function (item) {
            const action = item.status === "Pending" ? '<button type="button" data-action="reservation-status" data-id="' + item.id + '" data-status="Approved">Approve</button>' +
                '<button type="button" data-action="reservation-status" data-id="' + item.id + '" data-status="Declined">Decline</button>' : "-";
            return '<tr><td>' + escapeText(item.customerName) + '</td><td>' + item.date + '</td><td>' + item.time + '</td><td>' + item.guests + '</td><td>' + item.status + '</td><td>' + action + '</td></tr>';
        }).join("") + '</table></div>';
}

function renderRiderAssignments() {
    const readyOrders = getOrders().filter(function (order) { return order.type === "delivery" && order.status === "Ready"; });
    const riders = getUsers().filter(function (user) { return user.role === "rider" && user.active; });
    if (readyOrders.length === 0) {
        document.getElementById("assignOrders").innerHTML = "<p>No ready delivery orders waiting for a rider.</p>";
        return;
    }
    document.getElementById("assignOrders").innerHTML = '<div class="table-wrap"><table><tr><th>Order</th><th>Customer</th><th>Address</th><th>Assign Rider</th></tr>' +
        readyOrders.map(function (order) {
            const options = riders.map(function (rider) { return '<option value="' + rider.id + '" ' + (order.riderId === rider.id ? "selected" : "") + '>' + escapeText(rider.name) + '</option>'; }).join("");
            return '<tr><td>' + order.id + '</td><td>' + escapeText(order.customerName) + '</td><td>' + escapeText(order.address) + '</td><td><select id="rider-' + order.id + '">' + options + '</select> <button type="button" data-action="assign-rider" data-id="' + order.id + '">Assign</button></td></tr>';
        }).join("") + '</table></div>';
}

function loadSettingsForm() {
    const settings = getSettings();
    document.getElementById("openingTime").value = settings.opening || "09:00";
    document.getElementById("closingTime").value = settings.closing || "22:00";
    document.getElementById("deliveryCharge").value = settings.deliveryCharge || 0;
    document.getElementById("deliveryAreas").value = (settings.deliveryAreas || []).join(", ");
}

async function saveSettings(event) {
    event.preventDefault();
    clearErrors("settingsMessage");

    const opening = document.getElementById("openingTime").value;
    const closing = document.getElementById("closingTime").value;
    const chargeText = document.getElementById("deliveryCharge").value.trim();
    const deliveryCharge = Number(chargeText);
    const areas = document.getElementById("deliveryAreas").value.split(",").map(function (item) {
        return item.trim();
    }).filter(function (item) {
        return item !== "";
    });
    let valid = true;

    if (opening === "") {
        showError("settingsMessage", "Opening time is required.");
        valid = false;
    }

    if (closing === "") {
        showError("settingsMessage", "Closing time is required.");
        valid = false;
    } else if (opening !== "" && closing <= opening) {
        showError("settingsMessage", "Closing time must be later than opening time.");
        valid = false;
    }

    if (chargeText === "" || !Number.isFinite(deliveryCharge) || deliveryCharge < 0) {
        showError("settingsMessage", "Delivery charge must be a number greater than or equal to 0.");
        valid = false;
    }

    if (areas.length === 0) {
        showError("settingsMessage", "Enter at least one delivery area.");
        valid = false;
    }

    if (!valid) {
        return;
    }

    await saveData("caffinity_settings", {
        opening: opening,
        closing: closing,
        deliveryCharge: deliveryCharge,
        deliveryAreas: areas
    });

    setMessage("settingsMessage", "Cafe settings saved.", false);
}

// Shared table builder used by the dashboards.
function makeTable(headers, rows, allowHtml) {
    if (!rows.length) return "<p>No information available.</p>";
    return '<div class="table-wrap"><table><tr>' + headers.map(function (heading) { return '<th>' + escapeText(heading) + '</th>'; }).join("") + '</tr>' +
        rows.map(function (row) {
            return '<tr>' + row.map(function (cell, index) {
                return '<td>' + (allowHtml && index === row.length - 1 ? cell : escapeText(cell)) + '</td>';
            }).join("") + '</tr>';
        }).join("") + '</table></div>';
}

// Buttons created by JavaScript use this one click handler.
document.addEventListener("click", async function (event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    const id = Number(button.dataset.id);

    if (action === "add-cart") {
        const item = getItems().find(function (food) { return food.id === id; });
        if (!item || !item.available) return;
        const inCart = customerCart.find(function (cartItem) { return cartItem.id === id; });
        if (inCart) inCart.qty++;
        else customerCart.push({ id: item.id, name: item.name, price: item.price, qty: 1 });
        renderCart();
    }

    if (action === "cart-plus") changeCart(id, "add");
    if (action === "cart-minus") changeCart(id, "minus");
    if (action === "cart-remove") changeCart(id, "remove");

    if (action === "confirm-received") {
        const orders = getOrders();
        const order = orders.find(function (item) { return item.id === id; });
        if (order) order.status = "Received";
        await setOrders(orders);
        renderCustomerOrders();
    }

    if (action === "kitchen-status") {
        const orders = getOrders();
        const order = orders.find(function (item) { return item.id === id; });
        if (order) order.status = button.dataset.status;
        await setOrders(orders);
        renderKitchenOrders();
    }

    if (action === "save-prep") {
        const orders = getOrders();
        const order = orders.find(function (item) { return item.id === id; });
        const timeValue = document.getElementById("prep-" + id).value.trim();
        const time = Number(timeValue);
        if (timeValue === "" || !Number.isInteger(time) || time < 1) {
            alert("Preparation time must be a positive whole number.");
            return;
        }
        if (order) order.prepTime = time;
        await setOrders(orders);
        renderKitchenOrders();
    }

    if (action === "toggle-availability") {
        const items = getItems();
        const item = items.find(function (food) { return food.id === id; });
        if (item) item.available = !item.available;
        await setItems(items);
        renderKitchenMenu();
    }

    if (action === "rider-status") {
        const orders = getOrders();
        const order = orders.find(function (item) { return item.id === id; });
        if (order) {
            order.status = button.dataset.status;
            if (order.status === "Delivered") order.deliveredAt = new Date().toISOString();
        }
        await setOrders(orders);
        renderRider(getCurrentUser());
    }

    if (action === "cash-collected") {
        const orders = getOrders();
        const order = orders.find(function (item) { return item.id === id; });
        if (order) order.cashCollected = true;
        await setOrders(orders);
        renderRider(getCurrentUser());
    }

    if (action === "category-delete") {
        const categoryName = decodeURIComponent(button.dataset.id);
        const used = getItems().some(function (item) { return item.category === categoryName; });
        if (used) {
            alert("Move or delete the menu items in this category first.");
            return;
        }
        if (!confirm("Delete this category?")) return;
        await setCategories(getCategories().filter(function (item) { return item !== categoryName; }));
        renderAdmin();
    }

    if (action === "admin-edit-item") {
        const items = getItems();
        const item = items.find(function (food) { return food.id === id; });
        if (!item) return;
        const name = prompt("Item name:", item.name);
        if (name === null) return;
        const price = prompt("Price:", item.price);
        if (price === null) return;
        if (price.trim() === "" || !Number.isFinite(Number(price)) || Number(price) <= 0) {
            alert("Price must be a number greater than 0.");
            return;
        }
        const description = prompt("Description:", item.description);
        if (description === null) return;
        const category = prompt("Category:", item.category);
        if (category === null) return;
        const image = prompt("Photo URL (leave blank for no photo):", item.image || "");
        if (image === null) return;
        if (name.trim() === "" || description.trim() === "" || category.trim() === "") {
            alert("Item name, description and category are required.");
            return;
        }
        if (image.trim() !== "" && !isValidUrl(image.trim())) {
            alert("Photo URL must be a valid HTTP or HTTPS link.");
            return;
        }
        item.name = name.trim();
        item.price = Number(price);
        item.description = description.trim();
        item.category = category.trim();
        item.image = image.trim();
        const categories = getCategories();
        if (item.category && !categories.includes(item.category)) {
            categories.push(item.category);
            await setCategories(categories);
        }
        await setItems(items);
        renderAdminMenu();
    }

    if (action === "admin-delete-item") {
        if (!confirm("Delete this menu item?")) return;
        await setItems(getItems().filter(function (item) { return item.id !== id; }));
        renderAdminMenu();
    }

    if (action === "staff-toggle") {
        const users = getUsers();
        const staff = users.find(function (item) { return item.id === id; });
        if (staff) staff.active = !staff.active;
        await setUsers(users);
        renderStaff();
    }

    if (action === "staff-edit") {
        const users = getUsers();
        const staff = users.find(function (item) { return item.id === id; });
        if (!staff) return;
        const name = prompt("Staff name:", staff.name);
        if (name === null) return;
        const phone = prompt("Phone:", staff.phone);
        if (phone === null) return;
        if (!isValidName(name.trim())) {
            alert("Staff name must contain only letters and spaces and have at least 3 characters.");
            return;
        }
        if (!isValidPhone(phone.trim())) {
            alert("Enter an 11-digit Bangladeshi mobile number starting with 013-019.");
            return;
        }
        staff.name = name.trim();
        staff.phone = phone.trim();
        await setUsers(users);
        renderStaff();
    }

    if (action === "coupon-toggle") {
        const coupons = getCoupons();
        const coupon = coupons.find(function (item) { return item.id === id; });
        if (coupon) coupon.active = !coupon.active;
        await setCoupons(coupons);
        renderCoupons();
    }

    if (action === "reservation-status") {
        const reservations = getReservations();
        const reservation = reservations.find(function (item) { return item.id === id; });
        if (reservation) reservation.status = button.dataset.status;
        await setReservations(reservations);
        renderAdminReservations();
    }

    if (action === "assign-rider") {
        const riderId = Number(document.getElementById("rider-" + id).value);
        if (!riderId) {
            alert("Create an active rider account first.");
            return;
        }
        const orders = getOrders();
        const order = orders.find(function (item) { return item.id === id; });
        if (order) order.riderId = riderId;
        await setOrders(orders);
        renderRiderAssignments();
        alert("Rider assigned to order.");
    }
});
