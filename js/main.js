var STORAGE_KEY = "contacthub_contacts";

var avatarGradients = [
    "linear-gradient(135deg, #7C3AED, #4F46E5)",
    "linear-gradient(135deg, #3B82F6, #2563EB)",
    "linear-gradient(135deg, #10B981, #059669)",
    "linear-gradient(135deg, #F59E0B, #EA580C)",
    "linear-gradient(135deg, #EC4899, #E11D48)",
    "linear-gradient(135deg, #06B6D4, #0284C7)"
];

var groupBadgeClasses = {
    Family: "bg-primary-subtle text-primary",
    Friends: "bg-success-subtle text-success",
    Work: "bg-info-subtle text-info-emphasis",
    School: "bg-warning-subtle text-warning-emphasis",
    Other: "bg-secondary-subtle text-secondary"
};

var addContactButtonElement = document.querySelector("#addContactBtn");
var searchInputElement = document.querySelector("#searchInput");
var clearSearchButtonElement = document.querySelector("#clearSearchBtn");
var contactsGridElement = document.querySelector("#contacts-grid");
var contactsSubtitleElement = document.querySelector("#contactsSubtitle");
var totalCountElement = document.querySelector("#totalCount");
var favoritesCountElement = document.querySelector("#favoritesCount");
var emergencyCountElement = document.querySelector("#emergencyCount");
var favoritesListElement = document.querySelector("#favoritesList");
var emergencyListElement = document.querySelector("#emergencyList");

var contactModalElement = document.querySelector("#contactModal");
var contactModalTitleElement = document.querySelector("#contactModalTitle");
var contactFormElement = document.querySelector("#contactForm");
var contactIdInput = document.querySelector("#contactId");
var avatarPathInput = document.querySelector("#avatarPath");
var avatarPreviewElement = document.querySelector("#avatarPreview");
var avatarFileInput = document.querySelector("#avatarInput");
var removePhotoButtonElement = document.querySelector("#removePhotoBtn");
var contactNameInput = document.querySelector("#contactName");
var contactPhoneInput = document.querySelector("#contactPhone");
var contactEmailInput = document.querySelector("#contactEmail");
var contactAddressInput = document.querySelector("#contactAddress");
var contactGroupInput = document.querySelector("#contactGroup");
var contactNotesInput = document.querySelector("#contactNotes");
var contactFavoriteInput = document.querySelector("#contactFavorite");
var contactEmergencyInput = document.querySelector("#contactEmergency");
var nameErrorElement = document.querySelector("#nameError");
var phoneErrorElement = document.querySelector("#phoneError");
var emailErrorElement = document.querySelector("#emailError");

var deleteModalElement = document.querySelector("#deleteModal");
var deleteContactNameElement = document.querySelector("#deleteContactName");
var confirmDeleteButtonElement = document.querySelector("#confirmDeleteBtn");
var toastContainerElement = document.querySelector("#toastContainer");

var contactModal = new bootstrap.Modal(contactModalElement);
var deleteModal = new bootstrap.Modal(deleteModalElement);

var contactCollection = loadContacts();
var pendingDeleteId = null;

var escapeHtml = (rawText) =>
    String(rawText || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

var normalizePhone = (phoneNumber) =>
    String(phoneNumber || "").replace(/[\s\-().]/g, "");

var getInitials = (fullName) => {
    var nameParts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
    if (nameParts.length === 0) return "?";
    if (nameParts.length === 1) return nameParts[0].substring(0, 2).toUpperCase();
    return (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase();
};

var getAvatarGradient = (fullName) => {
    var textValue = String(fullName || "");
    var charTotal = 0;
    for (var i = 0; i < textValue.length; i++) {
        charTotal += textValue.charCodeAt(i);
    }
    return avatarGradients[charTotal % avatarGradients.length];
};

var createAvatarHtml = (selectedContact, sizeClass) =>
    selectedContact.avatar
        ? `<img src="${escapeHtml(selectedContact.avatar)}" alt="${escapeHtml(selectedContact.name)}" class="${sizeClass} rounded-3 object-fit-cover d-block">`
        : `
            <div class="${sizeClass} rounded-3 text-white fw-bold d-flex align-items-center justify-content-center"
                style="background: ${getAvatarGradient(selectedContact.name)};">
                ${escapeHtml(getInitials(selectedContact.name))}
            </div>`;

var createEmptyStateHtml = (searchQuery) => `
    <div class="col-12">
        <div class="text-center py-5 px-3">
            <div class="empty-icon-box bg-body-secondary text-secondary rounded-4 mx-auto mb-3 d-flex align-items-center justify-content-center">
                <i class="fa-solid ${searchQuery ? "fa-magnifying-glass" : "fa-address-book"} fs-2"></i>
            </div>
            <h3 class="fs-6 fw-semibold text-secondary mb-1">No contacts found</h3>
            <p class="small text-muted mb-0">
                ${searchQuery ? `No matches for "${escapeHtml(searchQuery)}"` : 'Click "Add Contact" to get started'}
            </p>
        </div>
    </div>`;

var createSidebarItemsHtml = (contactItems, panelVariant) => {
    var isFavoritePanel = panelVariant === "fav";
    if (contactItems.length === 0) {
        return `
            <div class="text-center text-muted small py-4">
                ${isFavoritePanel ? "No favorites yet" : "No emergency contacts"}
            </div>`;
    }

    return contactItems
        .map((selectedContact) => {
            var { name: contactName, phone: phoneNumber } = selectedContact;
            var callButtonStyle = isFavoritePanel
                ? "bg-success-subtle text-success"
                : "bg-danger-subtle text-danger";

            return `
                <div class="d-flex align-items-center gap-2 bg-light rounded-3 p-2 mb-2">
                    <div class="flex-shrink-0">
                        ${createAvatarHtml(selectedContact, "sidebar-avatar small")}
                    </div>
                    <div class="min-w-0 flex-grow-1">
                        <div class="fw-semibold small text-truncate">${escapeHtml(contactName)}</div>
                        <div class="text-muted small text-truncate">${escapeHtml(phoneNumber)}</div>
                    </div>
                    <a href="tel:${escapeHtml(normalizePhone(phoneNumber))}"
                        class="action-btn ${callButtonStyle} rounded-3 text-decoration-none d-inline-flex align-items-center justify-content-center flex-shrink-0"
                        title="Call ${escapeHtml(contactName)}" aria-label="Call ${escapeHtml(contactName)}">
                        <i class="fa-solid fa-phone small"></i>
                    </a>
                </div>`;
        })
        .join("");
};

var createContactCardHtml = (selectedContact) => {
    var {
        id: contactId,
        name: contactName,
        phone: phoneNumber,
        email: emailAddress,
        address: homeAddress,
        group: contactGroup,
        notes: contactNotes,
        isFavorite: isStarred,
        isEmergency: isUrgent
    } = selectedContact;

    var favBadgeHtml = isStarred
        ? `<span class="avatar-badge position-absolute top-0 start-100 translate-middle bg-warning border border-2 border-white rounded-circle text-white d-flex align-items-center justify-content-center" title="Favorite"><i class="fa-solid fa-star"></i></span>`
        : "";
    var emgBadgeHtml = isUrgent
        ? `<span class="avatar-badge position-absolute top-100 start-100 translate-middle bg-danger border border-2 border-white rounded-circle text-white d-flex align-items-center justify-content-center" title="Emergency"><i class="fa-solid fa-heart-pulse"></i></span>`
        : "";

    var emailRowHtml = emailAddress
        ? `
            <div class="d-flex align-items-center gap-2 mb-2">
                <span class="detail-icon bg-primary-subtle text-primary rounded-3 d-flex align-items-center justify-content-center flex-shrink-0">
                    <i class="fa-solid fa-envelope"></i>
                </span>
                <span class="small text-muted text-truncate">${escapeHtml(emailAddress)}</span>
            </div>`
        : "";

    var addressRowHtml = homeAddress
        ? `
            <div class="d-flex align-items-center gap-2 mb-2">
                <span class="detail-icon bg-success-subtle text-success rounded-3 d-flex align-items-center justify-content-center flex-shrink-0">
                    <i class="fa-solid fa-location-dot"></i>
                </span>
                <span class="small text-muted text-truncate">${escapeHtml(homeAddress)}</span>
            </div>`
        : "";

    var groupBadgeHtml = contactGroup
        ? `<span class="badge rounded-3 px-2 py-1 fw-semibold ${groupBadgeClasses[contactGroup] || groupBadgeClasses.Other}">${escapeHtml(contactGroup)}</span>`
        : "";

    var emergencyBadgeHtml = isUrgent
        ? `<span class="badge rounded-3 px-2 py-1 fw-semibold bg-danger-subtle text-danger"><i class="fa-solid fa-heart-pulse me-1"></i>Emergency</span>`
        : "";

    var badgesRowHtml = groupBadgeHtml || emergencyBadgeHtml
        ? `<div class="d-flex flex-wrap gap-2 mt-2">${groupBadgeHtml}${emergencyBadgeHtml}</div>`
        : "";

    var notesHtml = contactNotes
        ? `<p class="contact-notes small bg-light text-muted rounded-3 px-2 py-2 mt-2 mb-0">${escapeHtml(contactNotes)}</p>`
        : "";

    var emailActionHtml = emailAddress
        ? `
            <a href="mailto:${escapeHtml(emailAddress)}"
                class="action-btn bg-primary-subtle text-primary rounded-3 text-decoration-none d-inline-flex align-items-center justify-content-center"
                title="Email ${escapeHtml(contactName)}" aria-label="Email ${escapeHtml(contactName)}">
                <i class="fa-solid fa-envelope small"></i>
            </a>`
        : "";

    return `
        <div class="col-12 col-md-6">
            <article class="card card-lift bg-white border rounded-4 shadow-sm h-100 overflow-hidden d-flex flex-column"
                data-id="${escapeHtml(contactId)}">
                <div class="p-3 p-sm-4 flex-grow-1">
                    <div class="d-flex align-items-center gap-3 mb-3">
                        <div class="position-relative flex-shrink-0">
                            ${createAvatarHtml(selectedContact, "contact-avatar fs-5")}
                            ${favBadgeHtml}
                            ${emgBadgeHtml}
                        </div>
                        <div class="min-w-0 flex-grow-1">
                            <h3 class="fs-6 fw-bold mb-1 text-truncate">${escapeHtml(contactName)}</h3>
                            <div class="d-flex align-items-center gap-2">
                                <span class="detail-icon bg-info-subtle text-info-emphasis rounded-3 d-flex align-items-center justify-content-center flex-shrink-0">
                                    <i class="fa-solid fa-phone"></i>
                                </span>
                                <span class="small text-muted text-truncate">${escapeHtml(phoneNumber)}</span>
                            </div>
                        </div>
                    </div>

                    ${emailRowHtml}
                    ${addressRowHtml}
                    ${badgesRowHtml}
                    ${notesHtml}
                </div>

                <div class="bg-light border-top px-3 px-sm-4 py-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <div class="d-flex align-items-center gap-2">
                        <a href="tel:${escapeHtml(normalizePhone(phoneNumber))}"
                            class="action-btn bg-success-subtle text-success rounded-3 text-decoration-none d-inline-flex align-items-center justify-content-center"
                            title="Call ${escapeHtml(contactName)}" aria-label="Call ${escapeHtml(contactName)}">
                            <i class="fa-solid fa-phone small"></i>
                        </a>
                        ${emailActionHtml}
                    </div>

                    <div class="d-flex align-items-center gap-1">
                        <button type="button"
                            class="btn p-0 border-0 rounded-3 action-btn ${isStarred ? "bg-warning-subtle text-warning" : "text-secondary"}"
                            data-action="toggle-favorite"
                            title="${isStarred ? "Remove from favorites" : "Add to favorites"}"
                            aria-label="Toggle favorite">
                            <i class="${isStarred ? "fa-solid" : "fa-regular"} fa-star small"></i>
                        </button>
                        <button type="button"
                            class="btn p-0 border-0 rounded-3 action-btn ${isUrgent ? "bg-danger-subtle text-danger" : "text-secondary"}"
                            data-action="toggle-emergency"
                            title="${isUrgent ? "Remove from emergency" : "Mark as emergency"}"
                            aria-label="Toggle emergency">
                            <i class="fa-solid ${isUrgent ? "fa-heart-pulse" : "fa-heart"} small"></i>
                        </button>
                        <button type="button" class="btn p-0 border-0 rounded-3 action-btn text-secondary"
                            data-action="edit" title="Edit contact" aria-label="Edit contact">
                            <i class="fa-solid fa-pen small"></i>
                        </button>
                        <button type="button" class="btn p-0 border-0 rounded-3 action-btn text-danger"
                            data-action="delete" title="Delete contact" aria-label="Delete contact">
                            <i class="fa-solid fa-trash small"></i>
                        </button>
                    </div>
                </div>
            </article>
        </div>`;
};

function loadContacts() {
    try {
        var savedData = localStorage.getItem(STORAGE_KEY);
        if (!savedData) return [];
        var parsedContacts = JSON.parse(savedData);
        return Array.isArray(parsedContacts) ? parsedContacts : [];
    } catch (storageError) {
        return [];
    }
}

function saveContacts() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(contactCollection));
        return true;
    } catch (storageError) {
        showToast("Storage is full. Try removing a photo or using a smaller image.", "danger");
        return false;
    }
}

function showToast(toastMessage, toastVariant) {
    var variant = toastVariant || "success";
    var iconClasses = {
        success: "fa-circle-check text-success",
        danger: "fa-circle-exclamation text-danger",
        info: "fa-circle-info text-primary",
        warning: "fa-star text-warning"
    };
    var toastElement = document.createElement("div");
    toastElement.className = "toast border-0 rounded-4 shadow-lg align-items-center bg-white show";
    toastElement.setAttribute("role", "status");
    toastElement.setAttribute("aria-live", "polite");
    toastElement.innerHTML = `
        <div class="d-flex align-items-center px-3 py-2">
            <i class="fa-solid ${iconClasses[variant] || iconClasses.info} fs-5 me-2"></i>
            <div class="toast-body small fw-semibold text-dark px-1">${escapeHtml(toastMessage)}</div>
            <button type="button" class="btn-close ms-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>`;
    toastContainerElement.appendChild(toastElement);

    setTimeout(() => {
        toastElement.classList.remove("show");
        setTimeout(() => toastElement.remove(), 250);
    }, 3000);
}

function clearValidationErrors() {
    [contactNameInput, contactPhoneInput, contactEmailInput].forEach((inputElement) => {
        inputElement.classList.remove("is-invalid");
    });
}

function validateContactForm(editingId) {
    clearValidationErrors();
    var isValid = true;
    var trimmedName = contactNameInput.value.trim();
    var trimmedPhone = contactPhoneInput.value.trim();
    var trimmedEmail = contactEmailInput.value.trim();

    if (trimmedName.length < 2) {
        nameErrorElement.textContent = "Please enter a full name (at least 2 characters).";
        contactNameInput.classList.add("is-invalid");
        isValid = false;
    }

    var cleanPhone = normalizePhone(trimmedPhone);
    var phonePattern = /^\+?[0-9]{7,15}$/;
    if (!phonePattern.test(cleanPhone)) {
        phoneErrorElement.textContent = "Please enter a valid phone number (7-15 digits, e.g., 01012345678).";
        contactPhoneInput.classList.add("is-invalid");
        isValid = false;
    } else {
        var duplicateContact = contactCollection.find(
            (item) => normalizePhone(item.phone) === cleanPhone && item.id !== editingId
        );
        if (duplicateContact) {
            phoneErrorElement.textContent = `A contact with this phone number already exists (${duplicateContact.name}).`;
            contactPhoneInput.classList.add("is-invalid");
            isValid = false;
        }
    }

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        emailErrorElement.textContent = "Please enter a valid email address.";
        contactEmailInput.classList.add("is-invalid");
        isValid = false;
    }

    return isValid;
}

function displayContacts() {
    var searchQuery = searchInputElement.value.trim();
    var lowerQuery = searchQuery.toLowerCase();
    clearSearchButtonElement.classList.toggle("d-none", !searchInputElement.value);

    var filteredContacts = contactCollection.filter((selectedContact) => {
        if (!lowerQuery) return true;
        return (
            selectedContact.name.toLowerCase().includes(lowerQuery) ||
            selectedContact.phone.toLowerCase().includes(lowerQuery) ||
            (selectedContact.email && selectedContact.email.toLowerCase().includes(lowerQuery))
        );
    });

    var favoriteContacts = contactCollection.filter((item) => item.isFavorite);
    var emergencyContacts = contactCollection.filter((item) => item.isEmergency);
    var totalContacts = contactCollection.length;

    totalCountElement.textContent = totalContacts;
    favoritesCountElement.textContent = favoriteContacts.length;
    emergencyCountElement.textContent = emergencyContacts.length;
    contactsSubtitleElement.textContent = `Manage and organize your ${totalContacts} ${totalContacts === 1 ? "contact" : "contacts"}`;

    contactsGridElement.innerHTML = filteredContacts.length === 0
        ? createEmptyStateHtml(searchQuery)
        : filteredContacts.map(createContactCardHtml).join("");

    favoritesListElement.innerHTML = createSidebarItemsHtml(favoriteContacts, "fav");
    emergencyListElement.innerHTML = createSidebarItemsHtml(emergencyContacts, "emg");
}

function setAvatarPreview(imageDataUrl) {
    avatarPathInput.value = imageDataUrl || "";
    if (imageDataUrl) {
        avatarPreviewElement.innerHTML = `<img src="${escapeHtml(imageDataUrl)}" alt="Contact preview" class="w-100 h-100 object-fit-cover" />`;
        removePhotoButtonElement.classList.remove("d-none");
    } else {
        avatarPreviewElement.innerHTML = `<i class="fa-solid fa-user text-white fs-2"></i>`;
        removePhotoButtonElement.classList.add("d-none");
    }
}

function openAddModal() {
    contactFormElement.reset();
    clearValidationErrors();
    contactIdInput.value = "";
    setAvatarPreview("");
    contactModalTitleElement.textContent = "Add New Contact";
    contactModal.show();
}

function openEditModal(targetId) {
    var selectedContact = contactCollection.find((item) => item.id === targetId);
    if (!selectedContact) return;

    var {
        id: contactId,
        name: contactName,
        phone: phoneNumber,
        email: emailAddress,
        address: homeAddress,
        group: contactGroup,
        notes: contactNotes,
        avatar: avatarUrl,
        isFavorite: isStarred,
        isEmergency: isUrgent
    } = selectedContact;

    contactFormElement.reset();
    clearValidationErrors();
    contactIdInput.value = contactId;
    contactNameInput.value = contactName;
    contactPhoneInput.value = phoneNumber;
    contactEmailInput.value = emailAddress || "";
    contactAddressInput.value = homeAddress || "";
    contactGroupInput.value = contactGroup || "";
    contactNotesInput.value = contactNotes || "";
    contactFavoriteInput.checked = Boolean(isStarred);
    contactEmergencyInput.checked = Boolean(isUrgent);
    setAvatarPreview(avatarUrl || "");
    contactModalTitleElement.textContent = "Edit Contact";
    contactModal.show();
}

function handlePhotoUpload(changeEvent) {
    var selectedFile = changeEvent.target.files[0];
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
        showToast("Please select a valid image file.", "danger");
        changeEvent.target.value = "";
        return;
    }

    var fileReader = new FileReader();
    fileReader.onload = (loadEvent) => {
        var previewImage = new Image();
        previewImage.onload = () => {
            var maxSize = 240;
            var width = previewImage.width;
            var height = previewImage.height;

            if (width > height && width > maxSize) {
                height = Math.round((height * maxSize) / width);
                width = maxSize;
            } else if (height > maxSize) {
                width = Math.round((width * maxSize) / height);
                height = maxSize;
            }

            var canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            canvas.getContext("2d").drawImage(previewImage, 0, 0, width, height);
            setAvatarPreview(canvas.toDataURL("image/jpeg", 0.82));
        };
        previewImage.onerror = () => {
            showToast("Could not load that image. Please try another file.", "danger");
        };
        previewImage.src = loadEvent.target.result;
    };
    fileReader.readAsDataURL(selectedFile);
}

addContactButtonElement.addEventListener("click", openAddModal);

avatarFileInput.addEventListener("change", handlePhotoUpload);

removePhotoButtonElement.addEventListener("click", () => {
    setAvatarPreview("");
    avatarFileInput.value = "";
});

searchInputElement.addEventListener("input", displayContacts);

clearSearchButtonElement.addEventListener("click", () => {
    searchInputElement.value = "";
    displayContacts();
    searchInputElement.focus();
});

contactFormElement.addEventListener("submit", (submitEvent) => {
    submitEvent.preventDefault();
    var editingId = contactIdInput.value;

    if (!validateContactForm(editingId)) return;

    var contactData = {
        id: editingId || String(Date.now()) + "-" + Math.random().toString(36).slice(2, 7),
        name: contactNameInput.value.trim(),
        phone: contactPhoneInput.value.trim(),
        email: contactEmailInput.value.trim(),
        address: contactAddressInput.value.trim(),
        group: contactGroupInput.value,
        notes: contactNotesInput.value.trim(),
        avatar: avatarPathInput.value,
        isFavorite: contactFavoriteInput.checked,
        isEmergency: contactEmergencyInput.checked
    };

    var previousContacts = contactCollection.slice();

    if (editingId) {
        var existingIndex = contactCollection.findIndex((item) => item.id === editingId);
        if (existingIndex !== -1) {
            contactCollection[existingIndex] = contactData;
        }
    } else {
        contactCollection.unshift(contactData);
    }

    if (!saveContacts()) {
        contactCollection = previousContacts;
        return;
    }

    displayContacts();
    contactModal.hide();
    showToast(
        editingId ? `${contactData.name} has been updated.` : `${contactData.name} has been added.`,
        "success"
    );
});

contactsGridElement.addEventListener("click", (clickEvent) => {
    var actionButton = clickEvent.target.closest("[data-action]");
    if (!actionButton) return;

    var contactCard = actionButton.closest("[data-id]");
    if (!contactCard) return;

    var targetId = contactCard.getAttribute("data-id");
    var actionName = actionButton.getAttribute("data-action");
    var selectedContact = contactCollection.find((item) => item.id === targetId);
    if (!selectedContact) return;

    if (actionName === "toggle-favorite") {
        selectedContact.isFavorite = !selectedContact.isFavorite;
        saveContacts();
        displayContacts();
        showToast(
            selectedContact.isFavorite
                ? `${selectedContact.name} added to Favorites.`
                : `${selectedContact.name} removed from Favorites.`,
            selectedContact.isFavorite ? "warning" : "info"
        );
    } else if (actionName === "toggle-emergency") {
        selectedContact.isEmergency = !selectedContact.isEmergency;
        saveContacts();
        displayContacts();
        showToast(
            selectedContact.isEmergency
                ? `${selectedContact.name} marked as Emergency.`
                : `${selectedContact.name} removed from Emergency.`,
            selectedContact.isEmergency ? "danger" : "info"
        );
    } else if (actionName === "edit") {
        openEditModal(targetId);
    } else if (actionName === "delete") {
        pendingDeleteId = targetId;
        deleteContactNameElement.textContent = selectedContact.name;
        deleteModal.show();
    }
});

confirmDeleteButtonElement.addEventListener("click", () => {
    if (!pendingDeleteId) return;
    var removedContact = contactCollection.find((item) => item.id === pendingDeleteId);
    contactCollection = contactCollection.filter((item) => item.id !== pendingDeleteId);
    pendingDeleteId = null;
    saveContacts();
    displayContacts();
    deleteModal.hide();
    if (removedContact) {
        showToast(`${removedContact.name} has been deleted.`, "info");
    }
});

[contactNameInput, contactPhoneInput, contactEmailInput].forEach((inputElement) => {
    inputElement.addEventListener("input", () => {
        inputElement.classList.remove("is-invalid");
    });
});

displayContacts();
