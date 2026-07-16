(() => {
    const storageKey = "nobelcow-shortlist-v1";
    const compareLimit = 4;

    const parseCurrencyValue = (value) => {
        const numeric = Number.parseInt(String(value || "").replace(/[^\d]/g, ""), 10);
        return Number.isFinite(numeric) ? numeric : 0;
    };

    const formatCurrencyValue = (value) => {
        if (!value) {
            return "VND 0";
        }

        return `VND ${new Intl.NumberFormat("en-US").format(value)}`;
    };

    const createPropertyId = (title, url) => {
        const source = (url || title || "property").toLowerCase();
        return source
            .replace(/^https?:\/\/[^/]+/u, "")
            .replace(/[?#].*$/u, "")
            .replace(/[^a-z0-9]+/gu, "-")
            .replace(/^-+|-+$/gu, "");
    };

    const toAbsoluteUrl = (url) => {
        try {
            return new URL(url, window.location.href).href;
        } catch (error) {
            return url || window.location.href;
        }
    };

    const readState = () => {
        try {
            const parsed = JSON.parse(window.localStorage.getItem(storageKey) || "{}");
            return {
                items: Array.isArray(parsed.items) ? parsed.items : [],
                compareIds: Array.isArray(parsed.compareIds) ? parsed.compareIds : []
            };
        } catch (error) {
            return { items: [], compareIds: [] };
        }
    };

    let state = readState();

    const saveState = () => {
        window.localStorage.setItem(storageKey, JSON.stringify(state));
    };

    const getSavedItem = (id) => state.items.find((item) => item.id === id);
    const isSaved = (id) => Boolean(getSavedItem(id));
    const isCompared = (id) => state.compareIds.includes(id);

    const propertyRegistry = new Map();
    const bookmarkButtons = new Map();

    let drawer = null;
    let overlay = null;
    let liveRegion = null;
    let compareGrid = null;
    let shortlistList = null;
    let shortlistStats = {};
    let shortlistCountNodes = [];

    const announce = (message) => {
        if (!liveRegion) {
            return;
        }

        liveRegion.textContent = "";
        window.setTimeout(() => {
            liveRegion.textContent = message;
        }, 20);
    };

    const registerProperty = (property) => {
        if (!property?.id) {
            return null;
        }

        propertyRegistry.set(property.id, property);
        return property;
    };

    const syncProperty = (property) => {
        const existing = getSavedItem(property.id);
        if (!existing) {
            return;
        }

        Object.assign(existing, property);
        saveState();
    };

    const openShortlist = () => {
        if (!drawer || !overlay) {
            return;
        }

        document.body.classList.add("shortlist-open");
        drawer.setAttribute("aria-hidden", "false");
        overlay.hidden = false;
    };

    const closeShortlist = () => {
        if (!drawer || !overlay) {
            return;
        }

        document.body.classList.remove("shortlist-open");
        drawer.setAttribute("aria-hidden", "true");
        overlay.hidden = true;
    };

    const updateBookmarkButton = (button, id) => {
        const saved = isSaved(id);
        button.classList.toggle("is-active", saved);
        button.setAttribute("aria-pressed", String(saved));
        button.setAttribute("title", saved ? "Remove from shortlist" : "Add to shortlist");

        const label = button.querySelector(".bookmark-toggle-label");
        if (label) {
            label.textContent = saved ? "Saved" : "Bookmark";
        }
    };

    const refreshBookmarkButtons = () => {
        bookmarkButtons.forEach((buttons, id) => {
            buttons.forEach((button) => updateBookmarkButton(button, id));
        });
    };

    const updateShortlistCount = () => {
        shortlistCountNodes.forEach((node) => {
            node.textContent = String(state.items.length);
        });
    };

    const renderCompareGrid = () => {
        if (!compareGrid) {
            return;
        }

        const compareItems = state.compareIds
            .map((id) => getSavedItem(id))
            .filter(Boolean)
            .slice(0, compareLimit);

        if (compareItems.length < 2) {
            compareGrid.innerHTML = `
                <div class="shortlist-compare-empty">
                    <p>Select at least 2 homes to compare pricing, area, and location side by side.</p>
                </div>
            `;
            return;
        }

        const cards = compareItems.map((item) => `
            <article class="shortlist-compare-card">
                <p class="listing-card-tag">${item.tag || "Property"}</p>
                <h4>${item.title}</h4>
                <dl>
                    <div><dt>Price</dt><dd>${item.price || "On request"}</dd></div>
                    <div><dt>Area</dt><dd>${item.size || "Ask advisor"}</dd></div>
                    <div><dt>Bedrooms</dt><dd>${item.bedrooms || "Flexible"}</dd></div>
                    <div><dt>District</dt><dd>${item.location || "See details"}</dd></div>
                </dl>
            </article>
        `).join("");

        compareGrid.innerHTML = cards;
    };

    const renderShortlist = () => {
        if (!shortlistList) {
            return;
        }

        updateShortlistCount();

        if (!state.items.length) {
            shortlistList.innerHTML = `
                <li class="shortlist-empty-state">
                    <p>Bookmark homes to build a buyer shortlist for comparison, selection, and follow-up.</p>
                </li>
            `;
        } else {
            shortlistList.innerHTML = state.items.map((item) => `
                <li class="shortlist-item" data-shortlist-id="${item.id}">
                    <img src="${item.image || ""}" alt="${item.title}">
                    <div class="shortlist-item-body">
                        <div class="shortlist-item-head">
                            <div>
                                <p class="listing-card-tag">${item.tag || "Property"}</p>
                                <h4>${item.title}</h4>
                            </div>
                            <button class="shortlist-remove-btn" type="button" data-remove-id="${item.id}" aria-label="Remove ${item.title} from shortlist">
                                <span class="material-symbols-rounded" aria-hidden="true">close</span>
                            </button>
                        </div>
                        <p class="shortlist-item-price">${item.price || "On request"}</p>
                        <div class="shortlist-item-meta">
                            <span>${item.location || "Location pending"}</span>
                            <span>${item.bedrooms || "Bedrooms pending"}</span>
                            <span>${item.size || "Area pending"}</span>
                        </div>
                        <div class="shortlist-item-actions">
                            <label class="shortlist-compare-toggle">
                                <input type="checkbox" data-compare-id="${item.id}" ${isCompared(item.id) ? "checked" : ""}>
                                <span>Include in compare</span>
                            </label>
                            <a class="shortlist-view-link" href="${item.url || "#"}">View property</a>
                        </div>
                    </div>
                </li>
            `).join("");
        }

        const shortlistedValue = state.items.reduce((total, item) => total + parseCurrencyValue(item.price), 0);

        if (shortlistStats.count) {
            shortlistStats.count.textContent = String(state.items.length);
        }

        if (shortlistStats.value) {
            shortlistStats.value.textContent = formatCurrencyValue(shortlistedValue);
        }

        if (shortlistStats.compare) {
            shortlistStats.compare.textContent = `${state.compareIds.length}/${compareLimit}`;
        }

        renderCompareGrid();
    };

    const addProperty = (property) => {
        if (isSaved(property.id)) {
            return;
        }

        state.items.unshift(property);
        saveState();
        refreshBookmarkButtons();
        renderShortlist();
    };

    const removeProperty = (id) => {
        state.items = state.items.filter((item) => item.id !== id);
        state.compareIds = state.compareIds.filter((compareId) => compareId !== id);
        saveState();
        refreshBookmarkButtons();
        renderShortlist();
    };

    const toggleProperty = (property) => {
        if (isSaved(property.id)) {
            removeProperty(property.id);
            announce(`${property.title} removed from shortlist.`);
            return;
        }

        addProperty(property);
        announce(`${property.title} added to shortlist.`);
    };

    const toggleCompare = (id, checked) => {
        if (checked) {
            if (state.compareIds.length >= compareLimit) {
                announce(`You can compare up to ${compareLimit} homes at once.`);
                renderShortlist();
                return;
            }

            if (!state.compareIds.includes(id)) {
                state.compareIds.push(id);
            }
        } else {
            state.compareIds = state.compareIds.filter((compareId) => compareId !== id);
        }

        saveState();
        renderShortlist();
    };

    const createBookmarkButton = (property, variant = "card") => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `bookmark-toggle ${variant === "detail" ? "detail-bookmark-btn" : "listing-bookmark-btn"}`;
        button.innerHTML = `
            <span class="material-symbols-rounded" aria-hidden="true">bookmark</span>
            <span class="bookmark-toggle-label"></span>
        `;

        const buttons = bookmarkButtons.get(property.id) || [];
        buttons.push(button);
        bookmarkButtons.set(property.id, buttons);

        updateBookmarkButton(button, property.id);
        button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            syncProperty(property);
            toggleProperty(property);
        });

        return button;
    };

    const extractCardProperty = (card) => {
        const link = card.querySelector(".listing-row-link");
        const title = card.querySelector("h2")?.textContent?.trim();
        const price = card.querySelector(".listing-row-price")?.textContent?.trim();
        const tag = card.querySelector(".listing-card-tag")?.textContent?.trim();
        const meta = [...card.querySelectorAll(".listing-row-meta span")].map((node) => node.textContent.trim());
        const image = card.querySelector("img")?.getAttribute("src") || "";
        const url = link?.getAttribute("href") || "";

        if (!link || !title) {
            return null;
        }

        return registerProperty({
            id: createPropertyId(title, url),
            title,
            price,
            tag,
            location: meta[0] || "",
            bedrooms: meta[1] || "",
            size: meta[2] || "",
            image,
            url: toAbsoluteUrl(url)
        });
    };

    const extractDetailProperty = () => {
        const summary = document.querySelector(".detail-summary");
        const title = summary?.querySelector("h1")?.textContent?.trim();
        const price = summary?.querySelector(".detail-price")?.textContent?.trim();
        const eyebrow = summary?.querySelector(".eyebrow")?.textContent?.trim();
        const stats = [...document.querySelectorAll(".detail-stat strong")].map((node) => node.textContent.trim());
        const image = document.querySelector(".detail-main-image")?.getAttribute("src") || "";
        const location = stats[2] || "";
        const url = window.location.pathname.split("/").pop() || window.location.pathname;

        if (!summary || !title) {
            return null;
        }

        return registerProperty({
            id: createPropertyId(title, url),
            title,
            price,
            tag: eyebrow || "Listing",
            location,
            bedrooms: stats[0] || "",
            size: stats[1] || "",
            image,
            url: toAbsoluteUrl(window.location.href)
        });
    };

    const initCardBookmarks = () => {
        document.querySelectorAll(".listing-row-card").forEach((card) => {
            const property = extractCardProperty(card);
            if (!property || card.querySelector(".listing-bookmark-btn")) {
                return;
            }

            card.classList.add("has-bookmark");
            const button = createBookmarkButton(property, "card");
            card.appendChild(button);
            syncProperty(property);
        });
    };

    const initDetailBookmark = () => {
        const summary = document.querySelector(".detail-summary");
        const property = extractDetailProperty();

        if (!summary || !property || summary.querySelector(".detail-bookmark-actions")) {
            return;
        }

        const actions = document.createElement("div");
        actions.className = "detail-bookmark-actions";

        const bookmarkButton = createBookmarkButton(property, "detail");
        const openButton = document.createElement("button");
        openButton.type = "button";
        openButton.className = "detail-shortlist-open-btn";
        openButton.innerHTML = `
            <span class="material-symbols-rounded" aria-hidden="true">stacked_bar_chart</span>
            <span>Open shortlist</span>
        `;
        openButton.addEventListener("click", openShortlist);

        actions.append(bookmarkButton, openButton);
        summary.insertBefore(actions, summary.querySelector(".detail-stats"));
        syncProperty(property);
    };

    const buildHeaderTrigger = (className, label) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.innerHTML = `
            <span class="material-symbols-rounded" aria-hidden="true">bookmarks</span>
            <span class="shortlist-trigger-label">${label}</span>
            <span class="shortlist-count-badge">0</span>
        `;
        button.addEventListener("click", openShortlist);
        shortlistCountNodes.push(button.querySelector(".shortlist-count-badge"));
        return button;
    };

    const initHeaderShortlist = () => {
        const navActions = document.querySelector(".nav-actions");
        if (navActions && !navActions.querySelector(".site-shortlist-trigger")) {
            navActions.prepend(buildHeaderTrigger("site-shortlist-trigger", "Shortlist"));
        }

        if (!document.querySelector(".site-shortlist-fab")) {
            const fab = buildHeaderTrigger("site-shortlist-fab", "0");
            document.body.appendChild(fab);
        }
    };

    const initShortlistDrawer = () => {
        if (document.querySelector(".shortlist-drawer")) {
            return;
        }

        overlay = document.createElement("div");
        overlay.className = "shortlist-overlay";
        overlay.hidden = true;
        overlay.addEventListener("click", closeShortlist);

        drawer = document.createElement("aside");
        drawer.className = "shortlist-drawer";
        drawer.setAttribute("aria-hidden", "true");
        drawer.setAttribute("aria-label", "Saved property shortlist");
        drawer.innerHTML = `
            <div class="shortlist-drawer-head">
                <div>
                    <p class="eyebrow">Saved Shortlist</p>
                    <h2>Compare like a cart, decide like an investor.</h2>
                </div>
                <button class="shortlist-close-btn" type="button" aria-label="Close shortlist">
                    <span class="material-symbols-rounded" aria-hidden="true">close</span>
                </button>
            </div>
            <p class="shortlist-intro">Use bookmarks to collect homes, keep only the serious options in compare, and move the final set into advisor follow-up.</p>
            <div class="shortlist-stat-grid">
                <article><span data-shortlist-count>0</span><p>Saved homes</p></article>
                <article><span data-shortlist-value>VND 0</span><p>Combined shortlist value</p></article>
                <article><span data-shortlist-compare>0/${compareLimit}</span><p>Selected for compare</p></article>
            </div>
            <div class="shortlist-panel-section">
                <div class="shortlist-panel-head">
                    <h3>Saved properties</h3>
                    <button class="shortlist-clear-btn" type="button">Clear shortlist</button>
                </div>
                <ul class="shortlist-items"></ul>
            </div>
            <div class="shortlist-panel-section">
                <div class="shortlist-panel-head">
                    <h3>Compare selection</h3>
                    <a class="shortlist-mail-link" href="mailto:hello@nobelcow.vn?subject=Shortlist%20Consultation">Request advisor packet</a>
                </div>
                <div class="shortlist-compare-grid"></div>
            </div>
        `;

        liveRegion = document.createElement("div");
        liveRegion.className = "sr-only";
        liveRegion.setAttribute("aria-live", "polite");

        document.body.append(overlay, drawer, liveRegion);

        drawer.querySelector(".shortlist-close-btn")?.addEventListener("click", closeShortlist);
        drawer.querySelector(".shortlist-clear-btn")?.addEventListener("click", () => {
            state = { items: [], compareIds: [] };
            saveState();
            refreshBookmarkButtons();
            renderShortlist();
            announce("Shortlist cleared.");
        });

        drawer.addEventListener("click", (event) => {
            const removeButton = event.target.closest("[data-remove-id]");
            if (removeButton) {
                removeProperty(removeButton.getAttribute("data-remove-id"));
                announce("Property removed from shortlist.");
            }
        });

        drawer.addEventListener("change", (event) => {
            const compareInput = event.target;
            if (compareInput instanceof HTMLInputElement && compareInput.matches("[data-compare-id]")) {
                toggleCompare(compareInput.getAttribute("data-compare-id"), compareInput.checked);
            }
        });

        shortlistList = drawer.querySelector(".shortlist-items");
        compareGrid = drawer.querySelector(".shortlist-compare-grid");
        shortlistStats = {
            count: drawer.querySelector("[data-shortlist-count]"),
            value: drawer.querySelector("[data-shortlist-value]"),
            compare: drawer.querySelector("[data-shortlist-compare]")
        };
        shortlistCountNodes.push(shortlistStats.count);
    };

    const initMobileNav = () => {
        const toggle = document.querySelector(".topbar-mobile-toggle");
        const drawerNode = document.querySelector(".mobile-nav-drawer");
        const overlayNode = document.querySelector(".mobile-nav-overlay");
        const closeBtn = document.querySelector(".mobile-nav-close");

        if (!toggle || !drawerNode || !overlayNode || !closeBtn) {
            return;
        }

        const setMenuState = (isOpen) => {
            document.body.classList.toggle("mobile-nav-open", isOpen);
            toggle.setAttribute("aria-expanded", String(isOpen));
            drawerNode.setAttribute("aria-hidden", String(!isOpen));
            overlayNode.hidden = !isOpen;
        };

        toggle.addEventListener("click", () => {
            const isOpen = toggle.getAttribute("aria-expanded") === "true";
            setMenuState(!isOpen);
        });

        closeBtn.addEventListener("click", () => setMenuState(false));
        overlayNode.addEventListener("click", () => setMenuState(false));

        drawerNode.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => setMenuState(false));
        });

        window.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                setMenuState(false);
                closeShortlist();
            }
        });

        window.addEventListener("resize", () => {
            if (window.innerWidth > 720) {
                setMenuState(false);
            }
        });
    };

    const initViewToggle = () => {
        const container = document.getElementById("listing-container");
        const toggles = document.querySelectorAll(".view-btn");
        
        if (!container || !toggles.length) {
            return;
        }
        
        toggles.forEach((btn) => {
            btn.addEventListener("click", () => {
                const view = btn.getAttribute("data-view");
                
                toggles.forEach((t) => t.classList.remove("active"));
                btn.classList.add("active");
                
                if (view === "grid") {
                    container.classList.add("view-grid");
                } else {
                    container.classList.remove("view-grid");
                }
            });
        });
    };

    initMobileNav();
    initViewToggle();
    initShortlistDrawer();
    initHeaderShortlist();
    initCardBookmarks();
    initDetailBookmark();
    renderShortlist();
    refreshBookmarkButtons();
})();
