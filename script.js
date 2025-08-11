let tasks = [];
let currentEditingId = null;
let currentView = 'list';
let expandedQuadrant = null;
let reminderInterval = null;
let notifiedTasks = new Set();



// 将DOM元素引用声明为变量，但不立即赋值
let taskListEl, initialAddContainerEl, taskFormContainerEl;
let q1TasksEl, q2TasksEl, q3TasksEl, q4TasksEl;
let modalEl, modalTaskIdEl, modalTaskTitleEl, modalTaskPriorityEl, modalTaskStartEl, modalTaskEndEl;

// 简化的提醒方案（移除音频功能）
function createNotificationSound() {
    console.log('🔔 显示提醒通知...');
    
    // 方案1: 设备震动
    if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200, 100, 200]);
        console.log('📳 设备震动提醒');
    }
    
    // 方案2: 视觉闪烁提醒
    let flashCount = 0;
    const flashInterval = setInterval(() => {
        document.body.style.backgroundColor = flashCount % 2 === 0 ? '#ff6b6b' : '';
        flashCount++;
        if (flashCount >= 6) {
            clearInterval(flashInterval);
            document.body.style.backgroundColor = '';
        }
    }, 150);
    
    console.log('💡 视觉闪烁提醒');
}

// 显示持续的任务到期提醒
function showPersistentNotification(task) {
    // 创建持续通知容器（如果不存在）
    let notificationContainer = document.getElementById('persistent-notifications');
    if (!notificationContainer) {
        notificationContainer = document.createElement('div');
        notificationContainer.id = 'persistent-notifications';
        notificationContainer.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            max-width: 350px;
        `;
        document.body.appendChild(notificationContainer);
    }
    
    // 创建任务提醒通知
    const notification = document.createElement('div');
    notification.className = 'persistent-notification';
    notification.setAttribute('data-task-id', task.id);
    notification.innerHTML = `
        <div class="notification-content">
            <div class="notification-icon">⏰</div>
            <div class="notification-text">
                <div class="notification-title">任务已到期</div>
                <div class="notification-task">${task.title}</div>
                <div class="notification-time">到期时间: ${new Date(task.endDate).toLocaleString()}</div>
            </div>
            <button class="notification-close" onclick="clearTaskReminder('${task.id}')">
                <span class="material-icons">close</span>
            </button>
        </div>
    `;
    
    notification.style.cssText = `
        background: linear-gradient(135deg, #ff6b6b, #ff8e8e);
        color: white;
        padding: 16px;
        border-radius: 8px;
        box-shadow: 0 4px 16px rgba(255, 107, 107, 0.3);
        margin-bottom: 12px;
        animation: slideInRight 0.3s ease-out;
        border-left: 4px solid #ff4757;
    `;
    
    notificationContainer.appendChild(notification);
}

// 清除特定任务的提醒
function clearTaskReminder(taskId) {
    const notification = document.querySelector(`[data-task-id="${taskId}"]`);
    if (notification) {
        notification.style.animation = 'slideOutRight 0.3s ease-in';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
                
                // 如果容器为空，移除容器
                const container = document.getElementById('persistent-notifications');
                if (container && container.children.length === 0) {
                    container.remove();
                }
            }
        }, 300);
    }
}

// 清除所有提醒
function clearAllReminders() {
    const container = document.getElementById('persistent-notifications');
    if (container) {
        const notifications = container.querySelectorAll('.persistent-notification');
        notifications.forEach(notification => {
            notification.style.animation = 'slideOutRight 0.3s ease-in';
        });
        
        setTimeout(() => {
            container.remove();
        }, 300);
    }
}

// 修改任务提醒检查函数
function checkTaskReminders() {
    const now = new Date();
    const currentTime = now.getTime();
    
    // 只在调试模式下输出详细信息
    if (window.debugMode) {
        console.log('🕐 检查提醒时间:', now.toLocaleString());
        console.log('📋 当前任务数量:', tasks.length);
    }
    
    let hasNewReminders = false;
    
    tasks.forEach(task => {
        if (task.completed || !task.endDate) {
            return;
        }
        
        const endTime = new Date(task.endDate).getTime();
        const timeDiff = endTime - currentTime;
        const timeDiffSeconds = Math.round(timeDiff / 1000);
        
        // 简化日志输出
        if (window.debugMode) {
            console.log(`📝 任务 "${task.title}":`);
            console.log(`   结束时间: ${new Date(task.endDate).toLocaleString()}`);
            console.log(`   当前时间: ${now.toLocaleString()}`);
            console.log(`   时间差: ${timeDiffSeconds}秒`);
        }
        
        // 修改检查逻辑：任务已到期或即将到期（30秒内）
        const isOverdue = timeDiff <= 0; // 已过期
        const isAboutToDue = timeDiff > 0 && timeDiff <= 30000; // 30秒内到期
        
        if (isOverdue || isAboutToDue) {
            // 检查是否已经有该任务的持续提醒
            const existingReminder = document.querySelector(`[data-task-id="${task.id}"]`);
            if (!existingReminder) {
                hasNewReminders = true;
                
                if (window.debugMode) {
                    console.log(`🚨 任务${isOverdue ? '已过期' : '即将到期'}提醒: ${task.title}`);
                }
                
                // 显示持续页面提醒
                showPersistentNotification(task);
                
                // 创建通知音效
                createNotificationSound();
                
                // 浏览器通知
                if (Notification.permission === 'granted') {
                    new Notification('任务到期提醒', {
                        body: `任务「${task.title}」${isOverdue ? '已过期' : '即将到期'}`,
                        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23ff6b6b"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>',
                        tag: task.id,
                        requireInteraction: true
                    });
                }
            }
        }
    });
    
    if (!hasNewReminders && window.debugMode) {
        console.log('✅ 当前没有新的到期任务');
    }
}

// 改进的提醒系统启动
function startReminderSystem() {
    console.log('🚀 启动提醒系统');
    
    // 清除旧的定时器
    if (reminderInterval) {
        clearInterval(reminderInterval);
    }
    
    // 每2秒检查一次（更频繁）
    reminderInterval = setInterval(() => {
        checkTaskReminders();
    }, 2000);
    
    // 立即检查一次
    setTimeout(() => {
        checkTaskReminders();
    }, 500);
    
    console.log('✅ 提醒系统已启动，每2秒检查一次');
}

// 加载已提醒任务记录
function loadNotifiedTasks() {
    const stored = localStorage.getItem('notifiedTasks');
    if (stored) {
        notifiedTasks = new Set(JSON.parse(stored));
    }
}

// 保存已提醒任务记录
function saveNotifiedTasks() {
    localStorage.setItem('notifiedTasks', JSON.stringify([...notifiedTasks]));
}

function loadTasks() {
    const storedTasks = localStorage.getItem('tasks');
    if (storedTasks) {
        const parsedTasks = JSON.parse(storedTasks);
        // 只有当localStorage中有实际任务数据时才覆盖测试数据
        if (parsedTasks.length > 0) {
            tasks = parsedTasks;
        }
    }
    // 加载已提醒任务记录
    loadNotifiedTasks();
}

function saveTasks() {
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

function render() {
    console.log('=== 开始渲染 ===');
    console.log('当前任务数组:', tasks);
    console.log('任务数量:', tasks.length);
    
    taskListEl.innerHTML = '';
    const quadrantElements = [q1TasksEl, q2TasksEl, q3TasksEl, q4TasksEl];
    quadrantElements.forEach(el => el.innerHTML = '');
    
    const taskActionsEl = document.getElementById('task-actions');
    const quadrantSelectorEl = document.getElementById('quadrant-selector');

    // 根据当前视图和任务数量决定显示什么
    if (currentView === 'list') {
        // 列表视图逻辑
        if (tasks.length === 0) {
            console.log('列表视图：没有任务，显示初始添加按钮');
            initialAddContainerEl.style.display = 'block';
            taskFormContainerEl.style.display = 'none';
            if (taskActionsEl) taskActionsEl.style.display = 'none';
        } else {
            console.log('列表视图：有任务，显示任务表单和操作区域');
            initialAddContainerEl.style.display = 'none';
            taskFormContainerEl.style.display = 'block';
            
            if (!taskFormContainerEl.querySelector('form')) {
                taskFormContainerEl.innerHTML = createTaskInputForm();
                const form = taskFormContainerEl.querySelector('form');
                if(form) {
                    form.addEventListener('submit', handleAddTask);
                }
            }
            
            if (taskActionsEl) taskActionsEl.style.display = 'flex';
        }
    } else {
        // 四象限视图逻辑 - 隐藏所有列表视图相关元素
        console.log('四象限视图：隐藏列表视图元素');
        initialAddContainerEl.style.display = 'none';
        taskFormContainerEl.style.display = 'none';
        if (taskActionsEl) taskActionsEl.style.display = 'none';
    }

    // 计算每个象限的未完成任务数量
    const quadrantTaskCounts = [0, 0, 0, 0];
    tasks.forEach(task => {
        console.log(`任务 "${task.title}": 完成状态=${task.completed}, 优先级=${task.priority}`);
        if (!task.completed && task.priority >= 1 && task.priority <= 4) {
            quadrantTaskCounts[task.priority - 1]++;
        }
    });
    
    console.log('象限任务计数:', quadrantTaskCounts);

    // 更新任务计数显示
    quadrantTaskCounts.forEach((count, index) => {
        const countElement = document.getElementById(`q${index + 1}-count`);
        if (countElement) {
            countElement.textContent = count;
        }
    });

    const sortedTasks = [...tasks].sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return 0;
    });

    console.log('排序后的任务:', sortedTasks);

    sortedTasks.forEach(task => {
        console.log(`处理任务 "${task.title}": 完成=${task.completed}`);
        
        if (!task.id || !task.title || !task.priority) {
            console.warn('任务数据不完整:', task);
            return;
        }
        
        // 只在列表视图中添加到任务列表
        if (currentView === 'list') {
            const taskItem = createTaskElement(task);
            taskListEl.appendChild(taskItem);
        }
        
        // 在四象限视图中添加到对应象限
        if (!task.completed && task.priority >= 1 && task.priority <= 4) {
            const quadrantTaskItem = createTaskElement(task);
            quadrantElements[task.priority - 1].appendChild(quadrantTaskItem);
            console.log(`任务 "${task.title}" 已添加到象限 ${task.priority}`);
        }
    });
    
    const emptyMessages = [
        "太棒了！没有紧急任务。",
        "别忘了规划你的重要目标。",
        "很好，没有紧急的琐事。",
        "可以放松一下，或者规划新任务。"
    ];

    quadrantElements.forEach((el, index) => {
        // 只有在非展开模式或当前象限是展开象限时才检查空状态
        if (!expandedQuadrant || el.id === `q${index + 1}-tasks`) {
            if (el.children.length === 0) {
                el.innerHTML = `<div class="empty-state">${emptyMessages[index]}</div>`;
                console.log(`象限 ${index + 1} 为空，显示空状态消息`);
            } else {
                console.log(`象限 ${index + 1} 有 ${el.children.length} 个任务`);
            }
        }
    });
    

    

    
    console.log('=== 渲染完成 ===');
}

function createTaskInputForm(title = '') {
    return `
        <form class="task-input-form">
            <input type="text" class="task-input" placeholder="输入任务标题..." value="${title}" required>
            <button type="submit" class="task-submit-btn">提交</button>
        </form>
    `;
}

function createTaskElement(task) {
    const isListView = currentView === 'list';
    const priorityColors = {
        1: '#ff5252', // 重要且紧急 - 红色
        2: '#ff9800', // 重要不紧急 - 橙色  
        3: '#2196f3', // 不重要但紧急 - 蓝色
        4: '#4caf50'  // 不重要不紧急 - 绿色
    };
    
    const priorityLabels = {
        1: '重要且紧急',
        2: '重要不紧急', 
        3: '不重要但紧急',
        4: '不重要不紧急'
    };
    
    const formatTime = (timeStr) => {
        if (!timeStr) return '';
        const date = new Date(timeStr);
        return date.toLocaleString('zh-CN', {
            month: '2-digit',
            day: '2-digit', 
            hour: '2-digit',
            minute: '2-digit'
        });
    };
    
    const startTime = formatTime(task.startDate);
    const endTime = formatTime(task.endDate);
    const timeDisplay = startTime && endTime ? `${startTime} - ${endTime}` : 
                       startTime ? `开始: ${startTime}` : 
                       endTime ? `结束: ${endTime}` : '';
    
    const li = document.createElement('li');
    li.className = 'task-item';
    // 修复：同时设置 data-id 和 data-task-id 以确保兼容性
    li.setAttribute('data-id', task.id);
    li.setAttribute('data-task-id', task.id);
    li.setAttribute('data-priority', task.priority);
    
    if (task.completed) {
        li.classList.add('completed');
    }
    
    if (task.pinned) {
        li.classList.add('pinned');
    }
    
    li.innerHTML = `
        ${isListView ? `<div class="task-checkbox">
            <input type="checkbox" id="task-${task.id}" data-task-id="${task.id}">
        </div>` : ''}
        <div class="task-content">
            <span class="task-title ${task.completed ? 'completed-text' : ''}">${task.title || '未命名任务'}</span>
            <div class="task-meta">
                ${isListView ? `<span class="priority-dot" style="background-color: ${priorityColors[task.priority] || '#666'}"></span>
                <span class="task-priority" style="color: ${priorityColors[task.priority] || '#666'}">${priorityLabels[task.priority] || '未分类'}</span>` : ''}
                ${timeDisplay ? `<span class="task-time">${timeDisplay}</span>` : ''}
            </div>
        </div>
        <div class="task-buttons">
            ${isListView ? `<span class="complete-task ${task.completed ? 'completed' : ''}" title="${task.completed ? '标记为未完成' : '标记为完成'}" data-task-id="${task.id}" data-action="complete">
                <span class="material-icons">${task.completed ? 'check_circle' : 'check_circle_outline'}</span>
            </span>` : ''}
            ${isListView ? `<span class="edit-task" title="编辑任务" data-task-id="${task.id}" data-action="edit">
                <span class="material-icons">edit</span>
            </span>` : ''}
            <span class="copy-task" title="复制任务" data-task-id="${task.id}" data-action="copy">
                <span class="material-icons">content_copy</span>
            </span>
            <span class="pin-task ${task.pinned ? 'pinned' : ''}" title="${task.pinned ? '取消置顶' : '置顶任务'}" onclick="togglePin(event, '${task.id}')">
                <span class="material-icons">${task.pinned ? 'star' : 'star_border'}</span>
            </span>
            <span class="delete-task" title="删除任务" data-task-id="${task.id}" data-action="delete">
                <span class="material-icons">delete</span>
            </span>
        </div>
    `;
    
    // 四象限视图中不添加点击事件，只有添加任务页面才能点击编辑
    if (!isListView) {
        li.style.cursor = 'default';
    }
    
    return li;
}

function showInitialInput() {
    initialAddContainerEl.style.display = 'none';
    taskFormContainerEl.style.display = 'block';
    taskFormContainerEl.innerHTML = createTaskInputForm();

    const form = taskFormContainerEl.querySelector('form');
    if(form) {
        form.addEventListener('submit', handleAddTask);
    }
    taskFormContainerEl.querySelector('.task-input').focus();
}

function handleAddTask(event) {
    event.preventDefault();
    const input = event.target.querySelector('.task-input');
    const title = input.value.trim();
    if (title) {
        // 获取选中的象限
        const selectedQuadrant = document.querySelector('.quadrant-option.selected');
        const priority = selectedQuadrant ? parseInt(selectedQuadrant.dataset.priority) : 4;
        
        const newTask = {
            id: `task-${Date.now()}`,
            title: title,
            completed: false,
            priority: priority,
            createdAt: new Date().toISOString(),
            startDate: null,
            endDate: null,
            pinned: false,
        };
        tasks.unshift(newTask);
        
        // 重要：保存任务到localStorage
        saveTasks();
        
        // 清空输入框
        input.value = '';
        
        // 重新渲染
        render();
        
        // 清除选中状态
        document.querySelectorAll('.quadrant-option').forEach(option => {
            option.classList.remove('selected');
        });
        
        // 重新聚焦到输入框
        setTimeout(() => {
            const newInput = document.querySelector('.task-input');
            if (newInput) {
                newInput.focus();
            }
        }, 100);
    }
}

function toggleComplete(event, id) {
    event.stopPropagation();
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        
        // 如果任务完成，从已提醒列表中移除
        if (task.completed && notifiedTasks.has(id)) {
            notifiedTasks.delete(id);
            saveNotifiedTasks();
        }
        
        saveTasks();
        render();
    }
}

function togglePin(event, id) {
    event.stopPropagation();
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.pinned = !task.pinned;
        saveTasks();
        render();
    }
}

// 视图切换函数
function switchView(view) {
    const listView = document.getElementById('list-view');
    const quadrantView = document.getElementById('quadrant-view');
    const fortuneView = document.getElementById('fortune-view');
    const dashboardView = document.getElementById('dashboard-view');
    const tabButtons = document.querySelectorAll('.tab-button');
    
    // 更新当前视图状态
    currentView = view;
    
    // 隐藏所有视图
    if (listView) listView.style.display = 'none';
    if (quadrantView) quadrantView.style.display = 'none';
    if (fortuneView) fortuneView.style.display = 'none';
    if (dashboardView) dashboardView.style.display = 'none';
    
    // 移除所有标签的激活状态
    tabButtons.forEach(btn => btn.classList.remove('active'));
    
    // 切换视图显示
    if (view === 'list') {
        if (listView) listView.style.display = 'block';
        if (tabButtons[0]) tabButtons[0].classList.add('active');
        
        const taskActions = document.getElementById('task-actions');
        if (tasks.length > 0 && taskActions) {
            taskActions.style.display = 'flex';
        }
    } else if (view === 'quadrant') {
        if (quadrantView) quadrantView.style.display = 'grid';
        if (tabButtons[1]) tabButtons[1].classList.add('active');
        
        const taskActions = document.getElementById('task-actions');
        if (taskActions) {
            taskActions.style.display = 'none';
        }
        
        // 如果有展开的象限，恢复到正常状态
        if (expandedQuadrant) {
            const expandedEl = document.getElementById(expandedQuadrant);
            if (expandedEl) {
                quadrantView.classList.remove('fullscreen-mode');
                expandedEl.classList.remove('expanded');
                const expandBtn = expandedEl.querySelector('.expand-btn .material-icons');
                if (expandBtn) {
                    expandBtn.textContent = 'fullscreen';
                }
                expandedQuadrant = null;
                
                document.querySelectorAll('.quadrant').forEach(q => {
                    q.style.display = 'flex';
                });
            }
        }
    } else if (view === 'fortune') {
        if (fortuneView) fortuneView.style.display = 'block';
        if (tabButtons[2]) tabButtons[2].classList.add('active');
        
        const taskActions = document.getElementById('task-actions');
        if (taskActions) {
            taskActions.style.display = 'none';
        }
    } else if (view === 'dashboard') {
        if (dashboardView) dashboardView.style.display = 'block';
        if (tabButtons[3]) tabButtons[3].classList.add('active');
        
        const taskActions = document.getElementById('task-actions');
        if (taskActions) {
            taskActions.style.display = 'none';
        }
        
        // 初始化或更新图表
        initDashboardCharts();
    }
    
    // 重新渲染任务列表以更新图标显示（仅对任务相关视图）
    if (view === 'list' || view === 'quadrant') {
        render();
    }
}

// 模态框相关函数
function openModal(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    
    currentEditingId = taskId;
    
    // 填充模态框表单
    modalTaskTitleEl.value = task.title || '';
    modalTaskPriorityEl.value = task.priority || 1;
    modalTaskStartEl.value = task.startDate || '';
    modalTaskEndEl.value = task.endDate || '';
    
    // 显示模态框
    modalEl.style.display = 'block';
    
    // 聚焦到标题输入框
    setTimeout(() => {
        modalTaskTitleEl.focus();
        modalTaskTitleEl.select();
    }, 100);
}

function closeModal() {
    modalEl.style.display = 'none';
    currentEditingId = null;
    
    // 清空表单
    modalTaskTitleEl.value = '';
    modalTaskPriorityEl.value = '1';
    modalTaskStartEl.value = '';
    modalTaskEndEl.value = '';
}

function updateTask() {
    if (!currentEditingId) return;
    
    const task = tasks.find(t => t.id === currentEditingId);
    if (task) {
        task.title = modalTaskTitleEl.value.trim();
        task.priority = parseInt(modalTaskPriorityEl.value);
        task.startDate = modalTaskStartEl.value || null;
        task.endDate = modalTaskEndEl.value || null;
        
        saveTasks();
        closeModal();
        render();
    }
}

function deleteTask() {
    if (!currentEditingId) return;
    
    // 清除该任务的提醒
    clearTaskReminder(currentEditingId);
    
    tasks = tasks.filter(t => t.id !== currentEditingId);
    saveTasks();
    closeModal();
    render();
}

function duplicateTask() {
    if (!currentEditingId) return;
    const originalTask = tasks.find(t => t.id === currentEditingId);
    if(originalTask) {
        const newTask = {
            ...originalTask,
            id: `task-${Date.now()}`,
            title: `${originalTask.title} (副本)`,
        };
        const originalIndex = tasks.findIndex(t => t.id === currentEditingId);
        tasks.splice(originalIndex + 1, 0, newTask);
        saveTasks();
        closeModal();
        render();
    }
}

function setTop() {
    if (!currentEditingId) return;
    const taskIndex = tasks.findIndex(t => t.id === currentEditingId);
    if(taskIndex > 0) {
        const [taskToMove] = tasks.splice(taskIndex, 1);
        tasks.unshift(taskToMove);
    }
    saveTasks();
    closeModal();
    render();
}

function copyTask(event, taskId) {
    event.stopPropagation();
    const originalTask = tasks.find(t => t.id === taskId);
    if(originalTask) {
        const newTask = {
            ...originalTask,
            id: `task-${Date.now()}`,
            title: `${originalTask.title} (副本)`,
        };
        const originalIndex = tasks.findIndex(t => t.id === taskId);
        tasks.splice(originalIndex + 1, 0, newTask);
        saveTasks();
        render();
    }
}

function deleteTaskFromList(event, taskId) {
    event.stopPropagation();
    if (confirm('确定要删除这个任务吗？')) {
        // 从提醒记录中移除
        notifiedTasks.delete(taskId);
        
        tasks = tasks.filter(task => task.id !== taskId);
        saveTasks();
        render();
    }
}

function initSortable() {
    if (taskListEl) {
        new Sortable(taskListEl, {
            animation: 150,
            onEnd: function (evt) {
                if (evt.oldIndex !== evt.newIndex) {
                    const moved = tasks.splice(evt.oldIndex, 1)[0];
                    tasks.splice(evt.newIndex, 0, moved);
                    saveTasks();
                    render();
                }
            }
        });
    }
    
    const quadrantMap = {
        'q1-tasks': 1,
        'q2-tasks': 2,
        'q3-tasks': 3,
        'q4-tasks': 4
    };
    
    // 为四象限添加拖拽排序功能
    [q1TasksEl, q2TasksEl, q3TasksEl, q4TasksEl].forEach((el, idx) => {
        if (el) {
            new Sortable(el, {
                group: 'quadrants',
                animation: 150,
                onAdd: function (evt) {
                    const taskId = evt.item.dataset.id;
                    const task = tasks.find(t => t.id === taskId);
                    if (task) {
                        const quadrantId = evt.to.id;
                        task.priority = quadrantMap[quadrantId];
                        tasks = tasks.filter(t => t.id !== taskId);
                        let insertIdx = 0;
                        for (let i = 0; i < tasks.length; i++) {
                            if (tasks[i].priority > task.priority || 
                                (tasks[i].priority === task.priority && !tasks[i].pinned)) {
                                insertIdx = i;
                                break;
                            }
                            insertIdx = i + 1;
                        }
                        tasks.splice(insertIdx, 0, task);
                        saveTasks();
                        setTimeout(() => {
                            render();
                        }, 100);
                    }
                }
            });
        }
    });
}

function initTheme() {
    // 从本地存储加载主题设置
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
    } else {
        document.body.classList.remove('dark-mode');
    }
    
    // 绑定主题切换按钮事件
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', toggleTheme);
        console.log('主题切换按钮事件已绑定');
    }
}

// 主题切换函数
function toggleTheme() {
    const isDarkMode = document.body.classList.contains('dark-mode');
    const newTheme = isDarkMode ? 'light' : 'dark';
    
    if (newTheme === 'dark') {
        document.body.classList.add('dark-mode');
    } else {
        document.body.classList.remove('dark-mode');
    }
    
    localStorage.setItem('theme', newTheme);
    showPageNotification(`已切换到${newTheme === 'light' ? '浅色' : '深色'}主题`);
}

function makeDraggable(modal) {
    const modalContent = modal.querySelector('.modal-content');
    let isDragging = false;
    let currentX;
    let currentY;
    let initialX;
    let initialY;
    let xOffset = 0;
    let yOffset = 0;

    modalContent.addEventListener('mousedown', dragStart);
    document.addEventListener('mousemove', drag);
    document.addEventListener('mouseup', dragEnd);

    function dragStart(e) {
        if (e.target.closest('.modal-close') || e.target.closest('input') || e.target.closest('select') || e.target.closest('button')) {
            return;
        }
        
        initialX = e.clientX - xOffset;
        initialY = e.clientY - yOffset;

        if (e.target === modalContent || e.target.closest('.modal-header')) {
            isDragging = true;
            modalContent.classList.add('dragging');
        }
    }

    function drag(e) {
        if (isDragging) {
            e.preventDefault();
            currentX = e.clientX - initialX;
            currentY = e.clientY - initialY;

            xOffset = currentX;
            yOffset = currentY;

            modalContent.style.transform = `translate(${currentX}px, ${currentY}px)`;
            modalContent.style.margin = '0';
            modalContent.style.position = 'fixed';
            modalContent.style.top = '15%';
            modalContent.style.left = '50%';
            modalContent.style.marginLeft = '-250px';
        }
    }

    function dragEnd() {
        if (isDragging) {
            isDragging = false;
            modalContent.classList.remove('dragging');
        }
    }
}

// 请求通知权限
function requestNotificationPermission() {
    if ('Notification' in window) {
        if (Notification.permission === 'default') {
            Notification.requestPermission().then(permission => {
                console.log('通知权限:', permission);
                if (permission === 'granted') {
                    showPageNotification('✅ 通知权限已获取，将为您提供任务到期提醒');
                } else {
                    showPageNotification('⚠️ 通知权限被拒绝，将使用震动和视觉提醒');
                }
            });
        } else {
            console.log('当前通知权限:', Notification.permission);
        }
    } else {
        console.log('浏览器不支持通知功能');
    }
}

// 停止提醒系统
function stopReminderSystem() {
    if (reminderInterval) {
        clearInterval(reminderInterval);
        reminderInterval = null;
        console.log('🛑 提醒系统已停止');
    }
}

// 关闭帮助模态框
function closeHelpModal() {
    const helpModal = document.getElementById('help-modal');
    if (helpModal) {
        helpModal.style.display = 'none';
    }
}

// 页面通知显示函数
function showPageNotification(message) {
    // 移除现有通知
    const existingNotification = document.querySelector('.page-notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    // 创建新通知
    const notification = document.createElement('div');
    notification.className = 'page-notification';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #28a745;
        color: white;
        padding: 12px 20px;
        border-radius: 6px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        font-size: 14px;
        max-width: 300px;
        word-wrap: break-word;
        animation: slideInRight 0.3s ease-out;
    `;
    
    document.body.appendChild(notification);
    
    // 3秒后自动移除
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOutRight 0.3s ease-in';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
            }, 300);
        }
    }, 3000);
}





// 切换象限展开状态
function toggleQuadrantExpand(quadrantId) {
    const quadrantView = document.getElementById('quadrant-view');
    const targetQuadrant = document.getElementById(quadrantId);
    const expandBtn = targetQuadrant.querySelector('.expand-btn .material-icons');
    
    if (expandedQuadrant === quadrantId) {
        // 当前象限已展开，恢复到四象限布局
        quadrantView.classList.remove('fullscreen-mode');
        targetQuadrant.classList.remove('expanded');
        expandBtn.textContent = 'fullscreen';
        expandedQuadrant = null;
        
        // 显示所有象限
        document.querySelectorAll('.quadrant').forEach(q => {
            q.style.display = 'flex';
        });
    } else {
        // 展开目标象限
        if (expandedQuadrant) {
            // 如果有其他象限已展开，先恢复它
            const prevExpanded = document.getElementById(expandedQuadrant);
            prevExpanded.classList.remove('expanded');
            prevExpanded.querySelector('.expand-btn .material-icons').textContent = 'fullscreen';
        }
        
        quadrantView.classList.add('fullscreen-mode');
        targetQuadrant.classList.add('expanded');
        expandBtn.textContent = 'fullscreen_exit';
        expandedQuadrant = quadrantId;
        
        // 隐藏其他象限，只显示目标象限
        document.querySelectorAll('.quadrant').forEach(q => {
            if (q.id !== quadrantId) {
                q.style.display = 'none';
            } else {
                q.style.display = 'flex';
            }
        });
    }
    
    // 移除重新渲染调用，避免任务状态被重置
    // setTimeout(() => {
    //     render();
    // }, 100);
}

// 点击模态框外部关闭
window.onclick = function(event) {
    if (event.target === modalEl) {
        closeModal();
    }
    
    const helpModal = document.getElementById('help-modal');
    if (event.target === helpModal) {
        closeHelpModal();
    }
}

// 正向签文数据库
const fortuneDatabase = [
    {
        text: "今日贵人相助，事半功倍",
        meaning: "今天会有人给你重要的帮助，让你的工作更加顺利",
        advice: "保持开放的心态，善于接受他人的建议和帮助"
    },
    {
        text: "心想事成，好运连连",
        meaning: "你的愿望和计划都会顺利实现",
        advice: "继续保持积极的心态，相信自己的能力"
    },
    {
        text: "智慧如泉，灵感不断",
        meaning: "今天你的思维特别敏捷，创意源源不断",
        advice: "抓住灵感的瞬间，记录下你的好想法"
    },
    {
        text: "和气生财，人缘极佳",
        meaning: "今天的人际关系特别和谐，有利于合作",
        advice: "多与他人交流，建立良好的人际网络"
    },
    {
        text: "柳暗花明，转机将至",
        meaning: "困难即将过去，新的机会正在到来",
        advice: "保持耐心和信心，好事即将发生"
    },
    {
        text: "学而时习，进步神速",
        meaning: "今天是学习和提升自己的好日子",
        advice: "投入时间学习新知识，会有意想不到的收获"
    },
    {
        text: "健康平安，精力充沛",
        meaning: "今天身体状态很好，精神饱满",
        advice: "保持良好的作息，适当运动保持活力"
    },
    {
        text: "财源广进，收获满满",
        meaning: "今天在财务方面会有好消息",
        advice: "理性投资，把握机会但不要贪心"
    },
    {
        text: "创意无限，表现出色",
        meaning: "今天你的创造力和表现力都很突出",
        advice: "大胆展示自己的才华，不要害怕表现"
    },
    {
        text: "家和万事兴，温馨满怀",
        meaning: "今天家庭关系和谐，充满温暖",
        advice: "多陪伴家人，珍惜与亲人的美好时光"
    }
];

// 每日一签功能
class FortuneSystem {
    constructor() {
        this.hasDrawnToday = false;
        this.todaysFortune = null;
        this.init();
    }

    init() {
        this.updateDate();
        this.checkTodayStatus();
        this.bindEvents();
    }

    updateDate() {
        const now = new Date();
        const dateStr = now.toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
        });
        
        const lunarDate = this.getLunarDate(now);
        
        const currentDateEl = document.getElementById('current-date');
        const lunarDateEl = document.getElementById('lunar-date');
        
        if (currentDateEl) currentDateEl.textContent = dateStr;
        if (lunarDateEl) lunarDateEl.textContent = lunarDate;
    }

    getLunarDate(date) {
        // 简化的农历显示，实际项目中可以使用专门的农历库
        const lunarMonths = ['正月', '二月', '三月', '四月', '五月', '六月', 
                            '七月', '八月', '九月', '十月', '冬月', '腊月'];
        const month = lunarMonths[date.getMonth()];
        return `农历${month}`;  
    }

    checkTodayStatus() {
        const today = new Date().toDateString();
        const lastDrawDate = localStorage.getItem('lastFortuneDate');
        const savedFortune = localStorage.getItem('todaysFortune');

        if (lastDrawDate === today && savedFortune) {
            this.hasDrawnToday = true;
            this.todaysFortune = JSON.parse(savedFortune);
            this.showFortune();
        }
    }

    bindEvents() {
        const drawBtn = document.getElementById('draw-fortune-btn');
        const envelope = document.getElementById('fortune-envelope');
        const shareBtn = document.getElementById('share-fortune-btn');
        const resetBtn = document.getElementById('reset-fortune-btn');

        if (drawBtn) drawBtn.addEventListener('click', () => this.drawFortune());
        if (envelope) envelope.addEventListener('click', () => this.drawFortune());
        if (shareBtn) shareBtn.addEventListener('click', () => this.shareFortune());
        if (resetBtn) resetBtn.addEventListener('click', () => this.resetFortune());
    }

    drawFortune() {
        if (this.hasDrawnToday) {
            this.showMessage('今天已经抽过签了，明天再来吧！');
            return;
        }

        // 播放抽签动画
        this.playDrawAnimation();
        
        // 延迟显示结果
        setTimeout(() => {
            this.generateTodaysFortune();
            this.showFortune();
            this.createStarAnimation();
            this.saveTodaysFortune();
        }, 1500);
    }

    playDrawAnimation() {
        const envelope = document.getElementById('fortune-envelope');
        if (envelope) {
            envelope.style.transform = 'scale(1.1) rotateY(180deg)';
            envelope.style.transition = 'transform 1.5s ease';
        }
    }

    generateTodaysFortune() {
        const today = new Date();
        const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
        const index = seed % fortuneDatabase.length;
        this.todaysFortune = fortuneDatabase[index];
        this.hasDrawnToday = true;
    }

    showFortune() {
        const envelope = document.getElementById('fortune-envelope');
        const content = document.getElementById('fortune-content');
        const drawBtn = document.getElementById('draw-fortune-btn');
        const shareBtn = document.getElementById('share-fortune-btn');
        const resetBtn = document.getElementById('reset-fortune-btn');

        if (envelope) envelope.style.display = 'none';
        if (content) content.style.display = 'block';
        
        const fortuneTextEl = document.getElementById('fortune-text');
        const fortuneMeaningEl = document.getElementById('fortune-meaning');
        const fortuneAdviceEl = document.getElementById('fortune-advice');
        
        if (fortuneTextEl) fortuneTextEl.textContent = this.todaysFortune.text;
        if (fortuneMeaningEl) fortuneMeaningEl.textContent = this.todaysFortune.meaning;
        if (fortuneAdviceEl) fortuneAdviceEl.textContent = this.todaysFortune.advice;
        
        if (drawBtn) drawBtn.style.display = 'none';
        if (shareBtn) shareBtn.style.display = 'flex';
        if (resetBtn) resetBtn.style.display = 'flex';
    }

    createStarAnimation() {
        const container = document.getElementById('stars-container');
        if (!container) return;
        
        const starCount = 15;
        
        for (let i = 0; i < starCount; i++) {
            setTimeout(() => {
                const star = document.createElement('div');
                star.className = 'star';
                star.innerHTML = ['⭐', '✨', '🌟', '💫'][Math.floor(Math.random() * 4)];
                star.style.left = Math.random() * 100 + '%';
                star.style.animationDelay = Math.random() * 0.5 + 's';
                
                container.appendChild(star);
                
                setTimeout(() => {
                    star.remove();
                }, 3000);
            }, i * 100);
        }
    }

    saveTodaysFortune() {
        const today = new Date().toDateString();
        localStorage.setItem('lastFortuneDate', today);
        localStorage.setItem('todaysFortune', JSON.stringify(this.todaysFortune));
    }

    shareFortune() {
        const text = `我今天的签文是：${this.todaysFortune.text}\n${this.todaysFortune.meaning}`;
        
        if (navigator.share) {
            navigator.share({
                title: '每日一签',
                text: text
            });
        } else {
            navigator.clipboard.writeText(text).then(() => {
                this.showMessage('签文已复制到剪贴板！');
            });
        }
    }

    resetFortune() {
        // 确认重置操作
        if (!confirm('确定要重新抽签吗？这将清除今天的签文记录。')) {
            return;
        }

        // 重置状态
        this.hasDrawnToday = false;
        this.todaysFortune = null;
        
        // 清除本地存储
        localStorage.removeItem('lastFortuneDate');
        localStorage.removeItem('todaysFortune');
        
        // 重置UI显示
        this.resetUI();
        
        // 显示重置成功消息
        this.showMessage('已重置，可以重新抽签了！');
    }

    resetUI() {
        const envelope = document.getElementById('fortune-envelope');
        const content = document.getElementById('fortune-content');
        const drawBtn = document.getElementById('draw-fortune-btn');
        const shareBtn = document.getElementById('share-fortune-btn');
        const resetBtn = document.getElementById('reset-fortune-btn');

        // 显示信封，隐藏签文内容
        if (envelope) {
            envelope.style.display = 'block';
            envelope.style.transform = 'scale(1) rotateY(0deg)';
            envelope.style.transition = 'transform 0.3s ease';
        }
        if (content) content.style.display = 'none';
        
        // 重置按钮状态
        if (drawBtn) drawBtn.style.display = 'flex';
        if (shareBtn) shareBtn.style.display = 'none';
        if (resetBtn) resetBtn.style.display = 'none';
        
        // 清空签文内容
        const fortuneTextEl = document.getElementById('fortune-text');
        const fortuneMeaningEl = document.getElementById('fortune-meaning');
        const fortuneAdviceEl = document.getElementById('fortune-advice');
        
        if (fortuneTextEl) fortuneTextEl.textContent = '';
        if (fortuneMeaningEl) fortuneMeaningEl.textContent = '';
        if (fortuneAdviceEl) fortuneAdviceEl.textContent = '';
    }

    showMessage(message) {
        // 简单的消息提示
        const toast = document.createElement('div');
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0,0,0,0.8);
            color: white;
            padding: 12px 24px;
            border-radius: 6px;
            z-index: 10000;
        `;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 2000);
    }
}

// 在页面加载时添加清除所有提醒按钮
function addClearAllButton() {
    const header = document.querySelector('.header-top');
    if (header && !document.getElementById('clear-all-reminders-btn')) {
        const clearButton = document.createElement('button');
        clearButton.id = 'clear-all-reminders-btn';
        clearButton.innerHTML = '<span class="material-icons">clear_all</span> 清除提醒';
        clearButton.style.cssText = `
            background: #ff6b6b;
            color: white;
            border: none;
            border-radius: 6px;
            padding: 8px 12px;
            font-size: 12px;
            cursor: pointer;
            display: none;
            align-items: center;
            gap: 4px;
            transition: background-color 0.2s ease;
        `;
        clearButton.onclick = clearAllReminders;
        header.appendChild(clearButton);
        
        // 监听提醒容器变化，有提醒时显示按钮
        const observer = new MutationObserver(() => {
            const hasReminders = document.getElementById('persistent-notifications');
            clearButton.style.display = hasReminders ? 'flex' : 'none';
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }
}

// 更新统计数据的函数
function updateStats() {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.completed).length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    // 只更新可视化看板中的统计数据
    const dashboardTotalEl = document.getElementById('dashboard-total-tasks');
    const dashboardCompletedEl = document.getElementById('dashboard-completed-tasks');
    const dashboardRateEl = document.getElementById('dashboard-completion-rate');
    
    if (dashboardTotalEl) dashboardTotalEl.textContent = totalTasks;
    if (dashboardCompletedEl) dashboardCompletedEl.textContent = completedTasks;
    if (dashboardRateEl) dashboardRateEl.textContent = completionRate + '%';
}

// 初始化仪表板图表
function initDashboardCharts() {
    // 任务分布饼图
    const taskDistCtx = document.getElementById('taskDistributionChart');
    if (taskDistCtx) {
        const quadrantCounts = [0, 0, 0, 0];
        tasks.forEach(task => {
            if (task.priority >= 1 && task.priority <= 4) {
                quadrantCounts[task.priority - 1]++;
            }
        });
        
        // 改进的任务分布显示
        taskDistCtx.innerHTML = `
            <div style="text-align: center; padding: 20px; font-size: 14px;">
                <div style="margin-bottom: 10px;"><strong>📊 任务分布统计</strong></div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; text-align: left;">
                    <div style="color: #ef5350;">🔴 重要且紧急: ${quadrantCounts[0]}</div>
                    <div style="color: #ffa726;">🟠 重要不紧急: ${quadrantCounts[1]}</div>
                    <div style="color: #42a5f5;">🔵 不重要但紧急: ${quadrantCounts[2]}</div>
                    <div style="color: #66bb6a;">🟢 不重要不紧急: ${quadrantCounts[3]}</div>
                </div>
                <div style="margin-top: 15px; font-size: 12px; color: #666;">
                    总计: ${quadrantCounts.reduce((a, b) => a + b, 0)} 个任务
                </div>
            </div>
        `;
    }
    
    // 完成趋势图表
    const trendCtx = document.getElementById('completionTrendChart');
    if (trendCtx) {
        const completedTasks = tasks.filter(task => task.completed).length;
        const totalTasks = tasks.length;
        const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
        
        // 简单的完成趋势显示
        trendCtx.innerHTML = `
            <div style="text-align: center; padding: 20px; font-size: 14px;">
                <div style="margin-bottom: 15px;"><strong>📈 完成趋势</strong></div>
                <div style="margin-bottom: 10px;">
                    <div style="font-size: 24px; color: #4caf50; font-weight: bold;">${completionRate}%</div>
                    <div style="color: #666; font-size: 12px;">总体完成率</div>
                </div>
                <div style="background: #f5f5f5; border-radius: 10px; height: 8px; margin: 10px 0;">
                    <div style="background: linear-gradient(90deg, #4caf50, #8bc34a); height: 100%; width: ${completionRate}%; border-radius: 10px; transition: width 0.3s ease;"></div>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 12px; color: #666;">
                    <span>已完成: ${completedTasks}</span>
                    <span>总计: ${totalTasks}</span>
                </div>
            </div>
        `;
    }
    
    // 更新效率指标
    const completedTasks = tasks.filter(task => task.completed).length;
    const totalTasks = tasks.length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    const avgTimeEl = document.getElementById('avg-completion-time');
    const productivityEl = document.getElementById('productivity-score');
    
    if (avgTimeEl) avgTimeEl.textContent = '2.5天';
    if (productivityEl) productivityEl.textContent = `${completionRate}%`;
    
    // 调用统计数据更新函数
    updateStats();
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM加载完成，开始初始化...');
    
    // 在DOM加载完成后获取所有DOM元素引用
    taskListEl = document.getElementById('task-list');
    initialAddContainerEl = document.getElementById('initial-add-container');
    taskFormContainerEl = document.getElementById('task-form-container');
    
    q1TasksEl = document.getElementById('q1-tasks');
    q2TasksEl = document.getElementById('q2-tasks');
    q3TasksEl = document.getElementById('q3-tasks');
    q4TasksEl = document.getElementById('q4-tasks');
    
    modalEl = document.getElementById('task-modal');
    modalTaskIdEl = document.getElementById('modal-task-id');
    modalTaskTitleEl = document.getElementById('modal-task-title');
    modalTaskPriorityEl = document.getElementById('modal-task-priority');
    modalTaskStartEl = document.getElementById('modal-task-start');
    modalTaskEndEl = document.getElementById('modal-task-end');
    
    // 验证关键DOM元素是否存在
    if (!taskListEl || !initialAddContainerEl || !taskFormContainerEl) {
        console.error('关键DOM元素未找到！');
        return;
    }
    
    if (!modalEl || !modalTaskTitleEl || !modalTaskPriorityEl) {
        console.error('模态框DOM元素未找到！');
        return;
    }
    
    console.log('所有DOM元素已成功获取');
    
    loadTasks();
    initTheme();
    
    // 添加清除所有提醒按钮
    addClearAllButton();
    
    // 初始化每日一签系统
    const fortuneSystem = new FortuneSystem();
    
    // 绑定标签页切换事件
    const listTabBtn = document.getElementById('list-tab-btn');
    const quadrantTabBtn = document.getElementById('quadrant-tab-btn');
    const fortuneTabBtn = document.getElementById('fortune-tab-btn');
    
    if (listTabBtn) {
        listTabBtn.addEventListener('click', () => {
            console.log('切换到列表视图');
            switchView('list');
        });
        console.log('列表视图按钮事件已绑定');
    } else {
        console.error('列表视图按钮未找到！');
    }
    
    if (quadrantTabBtn) {
        quadrantTabBtn.addEventListener('click', () => {
            console.log('切换到四象限视图');
            switchView('quadrant');
        });
        console.log('四象限视图按钮事件已绑定');
    } else {
        console.error('四象限视图按钮未找到！');
    }
    
    // 添加每日一签标签页事件
    if (fortuneTabBtn) {
        fortuneTabBtn.addEventListener('click', function() {
            console.log('切换到每日一签视图');
            switchView('fortune');
        });
        console.log('每日一签视图按钮事件已绑定');
    }
    
    // 添加可视化看板标签页事件
    const dashboardTabBtn = document.getElementById('dashboard-tab-btn');
    
    if (dashboardTabBtn) {
        dashboardTabBtn.addEventListener('click', () => {
            console.log('切换到可视化看板视图');
            switchView('dashboard');
        });
        console.log('可视化看板视图按钮事件已绑定');
    } else {
        console.error('可视化看板视图按钮未找到！');
    }
    
    // 绑定添加任务按钮事件（只绑定list-view中的按钮）
    const initialAddBtn = document.querySelector('#list-view #initial-add-btn');
    if (initialAddBtn) {
        initialAddBtn.addEventListener('click', showInitialInput);
        console.log('添加任务按钮事件已绑定');
    } else {
        console.error('添加任务按钮未找到！');
    }
    
    // 绑定全选复选框事件 - 修复选择器问题
    const selectAllTasks = document.getElementById('select-all-tasks');
    if (selectAllTasks) {
        // 使用change事件而不是click事件，并添加调试信息
        selectAllTasks.addEventListener('change', function(e) {
            console.log('全选复选框被点击，当前状态:', e.target.checked);
            toggleSelectAllTasks();
        });
        console.log('全选复选框事件已绑定');
    } else {
        console.error('全选复选框未找到！');
    }
    
    // 绑定删除选中任务按钮事件（只绑定list-view中的按钮）
    const deleteSelectedBtn = document.querySelector('#list-view #delete-selected-btn');
    if (deleteSelectedBtn) {
        deleteSelectedBtn.addEventListener('click', deleteSelectedTasks);
        console.log('删除选中任务按钮事件已绑定');
    } else {
        console.error('删除选中任务按钮未找到！');
    }
    

    
    // 绑定象限放大按钮事件
    document.querySelectorAll('.expand-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const quadrantId = e.currentTarget.dataset.quadrant;
            if (quadrantId) {
                console.log('展开象限:', quadrantId);
                toggleQuadrantExpand(quadrantId);
            }
        });
    });
    
    // 绑定所有模态框关闭按钮事件
    document.querySelectorAll('.modal-close').forEach(closeBtn => {
        closeBtn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal) {
                if (modal.id === 'help-modal') {
                    closeHelpModal();
                } else {
                    closeModal();
                }
            }
        });
    });
    
    // 绑定模态框按钮事件
    const updateTaskBtn = document.getElementById('update-task-btn');
    if (updateTaskBtn) {
        updateTaskBtn.addEventListener('click', updateTask);
    }
    
    const setTopBtn = document.getElementById('set-top-btn');
    if (setTopBtn) {
        setTopBtn.addEventListener('click', setTop);
    }
    
    const duplicateTaskBtn = document.getElementById('duplicate-task-btn');
    if (duplicateTaskBtn) {
        duplicateTaskBtn.addEventListener('click', duplicateTask);
    }
    
    const deleteTaskBtn = document.getElementById('delete-task-btn');
    if (deleteTaskBtn) {
        deleteTaskBtn.addEventListener('click', deleteTask);
    }
    
    
    
    // 添加任务操作的事件委托（处理动态生成的任务元素）
    document.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;
        
        const taskId = target.dataset.taskId;
        const action = target.dataset.action;
        
        console.log('任务操作:', action, taskId);
        
        switch (action) {
            case 'edit':
                openModal(taskId);
                break;
            case 'copy':
                copyTask(e, taskId);
                break;
            case 'delete':
                deleteTaskFromList(e, taskId);
                break;
            case 'complete':
                toggleComplete(e, taskId);
                break;
        }
    });
    
    console.log('初始化完成');
    startReminderSystem();
    requestNotificationPermission();
    
    // 初始化拖拽排序
    setTimeout(initSortable, 100);
    
    // 初始化模态框拖拽
    if (modalEl) {
        makeDraggable(modalEl);
    }
    
    // 帮助链接点击事件
    const helpLink = document.getElementById('help-link');
    if (helpLink) {
        helpLink.addEventListener('click', function() {
            // 跳转到独立的帮助页面
            window.open('help.html', '_blank');
        });
    }
    
    // 键盘快捷键
    document.addEventListener('keydown', (e) => {
        // Ctrl+N 或 Cmd+N 添加新任务
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            if (currentView === 'list') {
                showInitialInput();
            }
        }
        
        // ESC 关闭模态框
        if (e.key === 'Escape') {
            closeModal();
            closeHelpModal();
        }
        
        // 按 Escape 键退出全屏模式
        if (e.key === 'Escape' && expandedQuadrant) {
            toggleQuadrantExpand(expandedQuadrant);
        }
    });
    
    // 使用事件委托为任务复选框添加change事件监听器
    document.addEventListener('change', function(e) {
        if (e.target.matches('.task-checkbox input[type="checkbox"]')) {
            console.log('任务复选框状态改变:', e.target.checked, e.target.dataset.taskId);
            // 移除完成状态同步，只更新全选复选框
            updateSelectAllCheckbox();
        }
    });
    
    // 初始化视图状态 - 确保默认显示列表视图
    console.log('初始化默认视图为列表视图');
    switchView('list');
    
    // 初始渲染
    render();
    
    // 渲染完成后更新全选复选框状态
    setTimeout(() => {
        updateSelectAllCheckbox();
    }, 100);
});

// 更新全选复选框状态
function updateSelectAllCheckbox() {
    // 只在列表视图中执行
    if (currentView !== 'list') {
        return;
    }
    
    const selectAllCheckbox = document.getElementById('select-all-tasks');
    if (!selectAllCheckbox) {
        console.log('全选复选框不存在');
        return;
    }
    
    // 防止在toggleSelectAllTasks执行期间被调用
    if (updateSelectAllCheckbox.isUpdating) {
        console.log('updateSelectAllCheckbox正在更新中，跳过此次调用');
        return;
    }
    
    updateSelectAllCheckbox.isUpdating = true;
    
    console.log('updateSelectAllCheckbox被调用');
    
    // 使用防抖处理，避免频繁更新
    clearTimeout(updateSelectAllCheckbox.timeout);
    updateSelectAllCheckbox.timeout = setTimeout(() => {
        // 只查询列表视图中的任务复选框
        const taskCheckboxes = document.querySelectorAll('#list-view .task-checkbox input[type="checkbox"]');
        const checkedCount = document.querySelectorAll('#list-view .task-checkbox input[type="checkbox"]:checked').length;
        
        console.log(`更新全选状态: 总任务数=${taskCheckboxes.length}, 选中数量=${checkedCount}`);
        
        if (taskCheckboxes.length === 0) {
            // 没有任务时，全选复选框不可用
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = false;
            selectAllCheckbox.disabled = true;
            console.log('设置全选复选框为禁用状态');
        } else if (checkedCount === 0) {
            // 没有选中任何任务
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = false;
            selectAllCheckbox.disabled = false;
            console.log('设置全选复选框为未选中状态');
        } else if (checkedCount === taskCheckboxes.length) {
            // 全部选中
            selectAllCheckbox.checked = true;
            selectAllCheckbox.indeterminate = false;
            selectAllCheckbox.disabled = false;
            console.log('设置全选复选框为全选状态');
        } else {
            // 部分选中 - 设置为未选中但显示半选状态
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = true;
            selectAllCheckbox.disabled = false;
            console.log('设置全选复选框为半选状态');
        }
        
        console.log(`全选复选框状态更新完成: checked=${selectAllCheckbox.checked}, indeterminate=${selectAllCheckbox.indeterminate}, disabled=${selectAllCheckbox.disabled}`);
        
        updateSelectAllCheckbox.isUpdating = false;
    }, 10);
}

// 全选/取消全选任务
function toggleSelectAllTasks() {
    // 只在列表视图中执行
    if (currentView !== 'list') {
        console.log('当前不在列表视图，跳过全选操作');
        return;
    }
    
    const selectAllCheckbox = document.getElementById('select-all-tasks');
    if (!selectAllCheckbox) {
        console.log('全选复选框不存在');
        return;
    }
    
    console.log('toggleSelectAllTasks被调用');
    
    // 获取列表视图中的所有任务复选框
    const taskCheckboxes = document.querySelectorAll('#list-view .task-checkbox input[type="checkbox"]');
    const checkedCount = document.querySelectorAll('#list-view .task-checkbox input[type="checkbox"]:checked').length;
    
    console.log(`当前状态: 总任务数=${taskCheckboxes.length}, 已选中=${checkedCount}`);
    
    // 根据当前选中的任务数量决定操作：如果全部未选中则全选，否则取消全选
    const shouldSelectAll = checkedCount === 0;
    
    console.log(`执行操作: ${shouldSelectAll ? '全选' : '取消全选'}`);
    
    // 设置所有任务复选框的状态
    taskCheckboxes.forEach(checkbox => {
        if (checkbox.checked !== shouldSelectAll) {
            checkbox.checked = shouldSelectAll;
            // 手动触发change事件以确保状态同步
            checkbox.dispatchEvent(new Event('change', { bubbles: true }));
        }
    });
    
    // 更新全选复选框状态
    selectAllCheckbox.checked = shouldSelectAll;
    selectAllCheckbox.indeterminate = false;
    
    console.log(`全选操作完成: 全选复选框状态=${selectAllCheckbox.checked}`);
}

// 删除选中的任务
function deleteSelectedTasks() {
    // 只在列表视图中执行
    if (currentView !== 'list') {
        showPageNotification('删除功能仅在列表视图中可用');
        return;
    }
    
    // 强制等待DOM更新完成
    setTimeout(() => {
        // 获取列表视图中所有选中的任务复选框
        const taskCheckboxes = document.querySelectorAll('#list-view .task-checkbox input[type="checkbox"]:checked');
        const selectedTaskIds = [];
        
        // 收集选中任务的ID - 直接从复选框获取
        taskCheckboxes.forEach(checkbox => {
            const taskId = checkbox.getAttribute('data-task-id');
            if (taskId) {
                selectedTaskIds.push(taskId);
                console.log(`收集到选中任务: ${taskId}`);
            }
        });
        
        console.log('最终选中的任务ID:', selectedTaskIds);
        console.log('当前所有任务ID:', tasks.map(t => t.id));
        
        if (selectedTaskIds.length === 0) {
            showPageNotification('请先选择要删除的任务');
            return;
        }
        
        if (confirm(`确定要删除选中的 ${selectedTaskIds.length} 个任务吗？`)) {
            // 从提醒记录中移除
            selectedTaskIds.forEach(id => {
                notifiedTasks.delete(id);
            });
            
            // 从任务列表中移除 - 使用严格的字符串比较
            const originalTasksLength = tasks.length;
            tasks = tasks.filter(task => {
                const shouldKeep = !selectedTaskIds.includes(task.id);
                console.log(`任务 ${task.id} (${task.title}): ${shouldKeep ? '保留' : '删除'}`);
                return shouldKeep;
            });
            
            console.log(`删除操作完成: 删除前${originalTasksLength}个任务, 删除后${tasks.length}个任务`);
            
            // 保存到本地存储
            saveTasks();
            
            // 重新渲染页面
            render();
            
            // 显示成功消息
            showPageNotification(`成功删除 ${selectedTaskIds.length} 个任务`);
            
            // 更新全选复选框状态
            setTimeout(() => {
                updateSelectAllCheckbox();
            }, 100);
        }
    }, 50);
}