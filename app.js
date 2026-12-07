let SUPABASE_URL = "";
let SUPABASE_KEY = "";
let categoriesCache = [];

function getHeaders() {
    return {
        "apikey": SUPABASE_KEY,
        // Authorization header omitted for publishable key
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    };
}

// Загрузка конфигурации из config.json
async function init() {
    try {
        const res = await fetch("config.json");
        const config = await res.json();
        SUPABASE_URL = config.supabaseUrl.replace(/\/$/, "");
        SUPABASE_KEY = config.supabaseKey;

        await loadCategories();
        await loadTasks();
    } catch (err) {
        console.error("Initialization error:", err);
        alert("Failed to load config.json or connect to Supabase.");
    }
}

// GET /categories?select=*
async function loadCategories() {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/categories?select=*&order=id.asc`, {
        headers: getHeaders()
    });
    categoriesCache = await res.json();

    const listEl = document.getElementById("categories-list");
    const taskSelect = document.getElementById("task-category");
    const filterSelect = document.getElementById("filter-category");

    listEl.innerHTML = "";
    taskSelect.innerHTML = '<option value="">Select category...</option>';
    filterSelect.innerHTML = '<option value="all">All Categories</option>';

    categoriesCache.forEach(cat => {
        const span = document.createElement("span");
        span.className = "tag";
        span.textContent = `${cat.name} (#${cat.id})`;
        listEl.appendChild(span);

        const opt1 = new Option(cat.name, cat.id);
        const opt2 = new Option(cat.name, cat.id);
        taskSelect.add(opt1);
        filterSelect.add(opt2);
    });
}

// POST /categories
document.getElementById("category-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("category-name");
    const name = input.value.trim();
    if (!name) return;

    await fetch(`${SUPABASE_URL}/rest/v1/categories`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ name })
    });

    input.value = "";
    await loadCategories();
});

// GET /tasks?select=*,categories(name) + фильтры
async function loadTasks() {
    const categoryFilter = document.getElementById("filter-category").value;
    const statusFilter = document.getElementById("filter-status").value;

    let url = `${SUPABASE_URL}/rest/v1/tasks?select=*,categories(name)&order=id.asc`;

    if (categoryFilter !== "all") {
        url += `&category_id=eq.${categoryFilter}`;
    }
    if (statusFilter !== "all") {
        url += `&completed=eq.${statusFilter}`;
    }

    const res = await fetch(url, { headers: getHeaders() });
    const tasks = await res.json();

    const tasksList = document.getElementById("tasks-list");
    tasksList.innerHTML = "";

    if (tasks.length === 0) {
        tasksList.innerHTML = '<p style="color:#6b7280;">No tasks found for selected filters.</p>';
        return;
    }

    tasks.forEach(task => {
        const categoryName = task.categories ? task.categories.name : "Uncategorized";
        const item = document.createElement("div");
        item.className = `task-item ${task.completed ? "completed" : ""}`;

        item.innerHTML = `
            <div class="task-left">
                <input type="checkbox" ${task.completed ? "checked" : ""} onchange="toggleComplete(${task.id}, this.checked)">
                <div>
                    <div class="task-header">
                        <span class="task-title">${escapeHtml(task.title)}</span>
                        <span class="badge">${escapeHtml(categoryName)}</span>
                    </div>
                    ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ""}
                </div>
            </div>
            <div class="task-actions">
                <button class="btn-edit" onclick="startEdit(${task.id}, '${escapeQuotes(task.title)}', '${escapeQuotes(task.description || "")}', ${task.category_id})">Edit</button>
                <button class="btn-danger" onclick="deleteTask(${task.id})">Delete</button>
            </div>
        `;
        tasksList.appendChild(item);
    });
}

// POST /tasks или PATCH /tasks?id=eq.X
document.getElementById("task-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("task-id").value;
    const title = document.getElementById("task-title").value.trim();
    const description = document.getElementById("task-description").value.trim();
    const categoryId = parseInt(document.getElementById("task-category").value, 10);

    const payload = {
        title,
        description: description || null,
        category_id: categoryId
    };

    if (id) {
        await fetch(`${SUPABASE_URL}/rest/v1/tasks?id=eq.${id}`, {
            method: "PATCH",
            headers: getHeaders(),
            body: JSON.stringify(payload)
        });
    } else {
        await fetch(`${SUPABASE_URL}/rest/v1/tasks`, {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify({ ...payload, completed: false })
        });
    }

    resetForm();
    await loadTasks();
});

// PATCH /tasks?id=eq.X (смена статуса completed)
async function toggleComplete(id, completed) {
    await fetch(`${SUPABASE_URL}/rest/v1/tasks?id=eq.${id}`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({ completed })
    });
    await loadTasks();
}

// DELETE /tasks?id=eq.X
async function deleteTask(id) {
    await fetch(`${SUPABASE_URL}/rest/v1/tasks?id=eq.${id}`, {
        method: "DELETE",
        headers: getHeaders()
    });
    await loadTasks();
}

function startEdit(id, title, description, categoryId) {
    document.getElementById("form-title").textContent = "Edit Task";
    document.getElementById("task-id").value = id;
    document.getElementById("task-title").value = title;
    document.getElementById("task-description").value = description;
    document.getElementById("task-category").value = categoryId || "";
    document.getElementById("save-btn").textContent = "Update Task";
    document.getElementById("cancel-edit-btn").classList.remove("hidden");
}

function resetForm() {
    document.getElementById("form-title").textContent = "Add New Task";
    document.getElementById("task-form").reset();
    document.getElementById("task-id").value = "";
    document.getElementById("save-btn").textContent = "Save Task";
    document.getElementById("cancel-edit-btn").classList.add("hidden");
}

document.getElementById("cancel-edit-btn").addEventListener("click", resetForm);
document.getElementById("filter-category").addEventListener("change", loadTasks);
document.getElementById("filter-status").addEventListener("change", loadTasks);

function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

function escapeQuotes(str) {
    return str.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, " ");
}

init();
