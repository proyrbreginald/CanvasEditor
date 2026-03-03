/**
 * layers.js - 图层管理模块
 * 负责处理图层的添加、删除、显示/隐藏和锁定/解锁等操作
 */

class LayerManager {
    constructor() {
        this.layers = [];
        this.folders = [];
        this.nextLayerId = 1;
        this.nextFolderId = 1;
        this.layersListElement = document.getElementById('layers-list');
        this.copiedData = null; // 存储复制的文件夹或图层数据
    }

    // 初始化图层管理器
    initialize(canvas) {
        this.canvas = canvas;
        this.setupEventListeners();
        
        // 为现有图层分配order属性
        this.initializeLayerOrders();
        
        return this;
    }
    
    // 初始化图层order属性
    initializeLayerOrders() {
        if (!this.canvas) return;
        
        const objects = this.canvas.getObjects();
        
        // 为没有order属性的图层分配order值
        this.layers.forEach(layer => {
            if (layer.order === undefined) {
                const canvasIndex = objects.indexOf(layer);
                if (canvasIndex !== -1) {
                    // 使用canvas索引作为初始order值，底层为0，顶层为最大值
                    layer.order = canvasIndex;
                }
            }
        });
        
        // 确保所有文件夹都有order属性
        this.folders.forEach((folder, index) => {
            if (folder.order === undefined) {
                // 为文件夹分配比现有图层更高的order值
                const maxLayerOrder = Math.max(0, ...this.layers.map(l => l.order || 0));
                folder.order = maxLayerOrder + index + 1;
            }
        });
    }

    // 设置事件监听
    setupEventListeners() {
        // 删除图层按钮
        document.getElementById('delete-layer').addEventListener('click', () => {
            this.deleteSelectedLayer();
        });
        
        // 创建文件夹按钮
        document.getElementById('create-folder').addEventListener('click', () => {
            this.createFolder();
        });
    }

    // 添加空图层
    // 添加对象到图层列表
    addLayer(obj) {
        if (!obj.id) {
            obj.id = `layer_${this.nextLayerId++}`;
        }
        
        if (!obj.name) {
            obj.name = `图层 ${this.layers.length + 1}`;
        }
        
        // 设置可见性和锁定属性（如果未设置）
        if (obj.visible === undefined) obj.visible = true;
        if (obj.locked === undefined) obj.locked = false;
        
        // 为图层分配order属性
        if (obj.order === undefined) {
            // 获取当前最高的order值
            const existingOrders = [];
            
            // 收集所有现有图层的order值
            this.layers.forEach(layer => {
                if (layer.order !== undefined) {
                    existingOrders.push(layer.order);
                }
            });
            
            // 收集所有文件夹的order值
            this.folders.forEach(folder => {
                if (folder.order !== undefined) {
                    existingOrders.push(folder.order);
                }
            });
            
            const maxOrder = existingOrders.length > 0 ? Math.max(...existingOrders) : 0;
            obj.order = maxOrder + 1; // 新图层放在最顶层
        }
        
        // 添加到图层数组
        this.layers.push(obj);
        
        // 将新图层移动到最顶层（符合PS逻辑：新图层在顶部）
        if (this.canvas) {
            const objects = this.canvas.getObjects();
            const currentIndex = objects.indexOf(obj);
            if (currentIndex !== -1 && currentIndex < objects.length - 1) {
                this.canvas.moveTo(obj, objects.length - 1);
            }
        }
        
        // 同步canvas索引与order属性（包含刷新图层列表）
        this.syncCanvasOrder();
    }

    // 从图层列表中移除图层
    removeLayer(layerId) {
        this.layers = this.layers.filter(layer => layer.id !== layerId);
        this.refreshLayersList();
    }

    // 删除选中的图层
    deleteSelectedLayer() {
        // 检查是否有选中的文件夹
        const selectedFolder = this.layersListElement.querySelector('.folder-item.active');
        if (selectedFolder) {
            const folderId = selectedFolder.dataset.folderId;
            const folder = this.folders.find(f => f.id === folderId);
            if (!folder) return;
            
            // 直接删除文件夹，不需要确认
            this.deleteFolder(folderId);
            return;
        }
        
        // 检查是否有选中的图层
        const activeObject = this.canvas.getActiveObject();
        if (!activeObject) return;
        
        // 获取对象的ID以便从图层列表中删除
        const objectId = activeObject.id;
        
        // 从画布中移除对象
        this.canvas.remove(activeObject);
        
        // 从图层列表中移除
        this.removeLayer(objectId);
        
        // 清除选择
        this.canvas.discardActiveObject();
        this.canvas.renderAll();
        
        // 保存状态
        canvasManager.saveState();
    }

    // 创建文件夹
    createFolder() {
        // 确保所有现有文件夹都有order属性
        this.folders.forEach((folder, index) => {
            if (folder.order === undefined) {
                folder.order = this.folders.length - index - 1;
            }
        });
        
        const folderId = `folder_${this.nextFolderId++}`;
        const folderName = `文件夹 ${this.folders.length + 1}`;
        
        // 获取当前最高的order值
        const existingOrders = [];
        
        // 收集所有现有文件夹的order值
        this.folders.forEach(folder => {
            if (folder.order !== undefined) {
                existingOrders.push(folder.order);
            }
        });
        
        // 收集所有现有图层的order值
        this.layers.forEach(layer => {
            if (layer.order !== undefined) {
                existingOrders.push(layer.order);
            }
        });
        
        const maxOrder = existingOrders.length > 0 ? Math.max(...existingOrders) : 0;
        
        const folder = {
            id: folderId,
            name: folderName,
            type: 'folder',
            expanded: true,
            children: [],
            parentId: null,
            visible: true,
            locked: false,
            order: maxOrder + 1 // 新文件夹放在最顶层
        };
        
        this.folders.push(folder);
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
    }

    // 添加图层到文件夹
    addLayerToFolder(layerId, folderId) {
        const layer = this.layers.find(l => l.id === layerId);
        const folder = this.folders.find(f => f.id === folderId);
        
        if (layer && folder) {
            // 从原位置移除
            if (layer.parentId) {
                const oldParent = this.folders.find(f => f.id === layer.parentId);
                if (oldParent) {
                    oldParent.children = oldParent.children.filter(id => id !== layerId);
                }
            }
            
            // 添加到新文件夹
            layer.parentId = folderId;
            folder.children.push(layerId);
            
            // 更新文件夹内图层的order值
            this.updateFolderChildrenOrder(folder);
            
            // 同步canvas索引与order属性
            this.syncCanvasOrder();
            
            this.refreshLayersList();
            
            // 保存状态
            canvasManager.saveState();
        }
    }

    // 从文件夹移除图层
    removeLayerFromFolder(layerId) {
        const layer = this.layers.find(l => l.id === layerId);
        if (layer && layer.parentId) {
            const folder = this.folders.find(f => f.id === layer.parentId);
            if (folder) {
                folder.children = folder.children.filter(id => id !== layerId);
                layer.parentId = null;
                
                // 同步canvas索引与order属性
                this.syncCanvasOrder();
                
                this.refreshLayersList();
                
                // 保存状态
                canvasManager.saveState();
            }
        }
    }

    // 切换文件夹展开/折叠状态
    toggleFolder(folderId) {
        const folder = this.folders.find(f => f.id === folderId);
        if (folder) {
            folder.expanded = !folder.expanded;
            this.refreshLayersList();
        }
    }
    
    // 删除文件夹（内部方法，不包含确认对话框）
    deleteFolder(folderId) {
        const folder = this.folders.find(f => f.id === folderId);
        if (!folder) return;
        
        // 将文件夹内的所有图层移出到根目录
        folder.children.forEach(layerId => {
            const layer = this.layers.find(l => l.id === layerId);
            if (layer) {
                layer.parentId = null;
            }
        });
        
        // 从文件夹数组中移除
        this.folders = this.folders.filter(f => f.id !== folderId);
        
        // 同步canvas索引与order属性
        this.syncCanvasOrder();
        
        // 刷新图层列表
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
    }

    // 刷新图层列表UI
    refreshLayersList() {
        if (!this.layersListElement) return;
        
        // 保存当前选中的文件夹ID
        const selectedFolder = this.layersListElement.querySelector('.folder-item.active');
        const selectedFolderId = selectedFolder ? selectedFolder.dataset.folderId : null;
        
        // 清空当前列表
        this.layersListElement.innerHTML = '';
        
        // 获取画布上的所有对象
        const objects = this.canvas.getObjects();
        this.layers = [];
        
        // 更新图层数组
        objects.forEach(obj => {
            if (!obj.id) obj.id = `layer_${this.nextLayerId++}`;
            if (!obj.name) obj.name = `图层 ${this.layers.length + 1}`;
            if (obj.visible === undefined) obj.visible = true;
            if (obj.locked === undefined) obj.locked = false;
            if (!obj.parentId) obj.parentId = null;
            
            this.layers.push(obj);
        });
        
        // 渲染树状结构
        this.renderTreeStructure();
        
        // 恢复文件夹选中状态
        if (selectedFolderId) {
            const folderItem = this.layersListElement.querySelector(`[data-folder-id="${selectedFolderId}"]`);
            if (folderItem) {
                folderItem.classList.add('active');
            }
        }
    }

    // 渲染树状结构
    renderTreeStructure() {
        // 创建混合项目数组（文件夹和未分组图层）
        const mixedItems = [];
        
        // 添加文件夹到混合数组
        this.folders.forEach(folder => {
            mixedItems.push({
                type: 'folder',
                item: folder,
                order: folder.order || 0
            });
        });
        
        // 添加未分组的图层到混合数组
        const ungroupedLayers = this.layers.filter(layer => !layer.parentId);
        
        ungroupedLayers.forEach(layer => {
            mixedItems.push({
                type: 'layer',
                item: layer,
                order: layer.order || 0 // 使用图层的order属性，与getMixedItemsSorted保持一致
            });
        });
        
        // 按order排序，高order值在前（顶层在前，从上往下排列）
        mixedItems.sort((a, b) => b.order - a.order);
        
        // 渲染混合项目
        mixedItems.forEach((mixedItem, index) => {
            if (mixedItem.type === 'folder') {
                const folder = mixedItem.item;
                this.createFolderItem(folder);
                
                // 如果文件夹展开，渲染其子图层
                if (folder.expanded) {
                    const objects = this.canvas.getObjects();
                    const folderLayers = folder.children
                        .map(layerId => this.layers.find(l => l.id === layerId))
                        .filter(layer => layer)
                        .sort((a, b) => {
                            return objects.indexOf(b) - objects.indexOf(a); // 顶层在前，从上往下排列
                        });
                    
                    folderLayers.forEach((layer, childIndex) => {
                        this.createLayerItem(layer, childIndex, true, folder.id);
                    });
                }
            } else {
                const layer = mixedItem.item;
                this.createLayerItem(layer, index, false);
            }
        });
    }

    // 创建文件夹项
    createFolderItem(folder) {
        const folderItem = document.createElement('div');
        folderItem.className = 'folder-item'; // 文件夹容器
        folderItem.dataset.folderId = folder.id;
        
        // 创建文件夹头部容器
        const folderHeader = document.createElement('div');
        folderHeader.className = 'folder-header';
        
        // 可见性图标
        const visibilityIcon = document.createElement('span');
        visibilityIcon.className = 'folder-visibility';
        visibilityIcon.innerHTML = folder.visible ? 
            '<i class="fas fa-eye"></i>' : 
            '<i class="fas fa-eye-slash"></i>';
        
        // 文件夹层叠数值（使用整数.x格式）
        const folderIndex = document.createElement('span');
        folderIndex.className = 'folder-index';
        
        // 计算文件夹的层级顺序（使用整数）
        const mixedItems = this.getMixedItemsSorted();
        const folderMixedPosition = mixedItems.findIndex(item => 
            item.type === 'folder' && item.item.id === folder.id
        );
        const folderNumber = mixedItems.length - folderMixedPosition; // 顶层为最大数值
        folderIndex.textContent = `${folderNumber}.x`; // 文件夹使用整数.x格式
        folderIndex.title = `文件夹层级: ${folderNumber}.x`;
        
        // 展开/折叠图标
        const folderToggle = document.createElement('span');
        folderToggle.className = `folder-toggle ${folder.expanded ? 'expanded' : ''}`;
        folderToggle.textContent = folder.expanded ? '▼' : '▶';
        
        // 文件夹图标
        const folderIcon = document.createElement('span');
        folderIcon.className = 'folder-icon';
        folderIcon.textContent = '📁';
        
        // 文件夹名称
        const folderName = document.createElement('span');
        folderName.className = 'folder-name';
        folderName.contentEditable = true;
        folderName.textContent = folder.name;
        
        // 锁定图标
        const lockIcon = document.createElement('span');
        lockIcon.className = 'folder-lock';
        lockIcon.innerHTML = folder.locked ? 
            '<i class="fas fa-lock"></i>' : 
            '<i class="fas fa-unlock"></i>';
        
        // 文件夹顺序控制按钮
        const orderControls = document.createElement('div');
        orderControls.className = 'folder-order-controls';
        
        const upBtn = document.createElement('button');
        upBtn.className = 'folder-order-btn move-up';
        upBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
        upBtn.title = '上移文件夹';
        
        const downBtn = document.createElement('button');
        downBtn.className = 'folder-order-btn move-down';
        downBtn.innerHTML = '<i class="fas fa-arrow-down"></i>';
        downBtn.title = '下移文件夹';
        
        // 设置按钮禁用状态（基于混合排序位置）
        const folderMixedPosition2 = mixedItems.findIndex(item => 
            item.type === 'folder' && item.item.id === folder.id
        );
        upBtn.disabled = folderMixedPosition2 === 0;
        downBtn.disabled = folderMixedPosition2 === mixedItems.length - 1;
        
        orderControls.appendChild(upBtn);
        orderControls.appendChild(downBtn);
        
        // 将所有元素添加到文件夹头部
        folderHeader.appendChild(visibilityIcon);
        folderHeader.appendChild(folderIndex);
        folderHeader.appendChild(folderToggle);
        folderHeader.appendChild(folderIcon);
        folderHeader.appendChild(folderName);
        folderHeader.appendChild(lockIcon);
        folderHeader.appendChild(orderControls);
        
        // 将头部添加到文件夹项
        folderItem.appendChild(folderHeader);
        
        this.addFolderItemEventListeners(folderItem, folder);
        this.layersListElement.appendChild(folderItem);
    }

    // 创建图层列表项
    createLayerItem(layer, index, isChild = false, parentFolderId = null) {
        const layerItem = document.createElement('div');
        layerItem.className = isChild ? 'layer-item layer-child' : 'layer-item';
        layerItem.dataset.layerId = layer.id;
        layerItem.dataset.layerIndex = index;
        if (parentFolderId) {
            layerItem.dataset.parentFolderId = parentFolderId;
        }
        
        // 如果是当前选中的图层，添加active类
        const activeObject = this.canvas.getActiveObject();
        if (activeObject && activeObject.id === layer.id) {
            layerItem.classList.add('active');
        }
        
        // 可见性图标
        const visibilityIcon = document.createElement('span');
        visibilityIcon.className = 'layer-visibility';
        visibilityIcon.innerHTML = layer.visible ? 
            '<i class="fas fa-eye"></i>' : 
            '<i class="fas fa-eye-slash"></i>';
        
        // 层叠关系数值
        const layerIndex = document.createElement('span');
        layerIndex.className = 'layer-index';
        
        // 使用新的小数层级计算方法
        const layerNumber = this.calculateDecimalLayerIndex(layer, isChild, parentFolderId);
        if (isChild && parentFolderId) {
            // 文件夹内的图层显示小数
            layerIndex.textContent = layerNumber.toFixed(1);
            layerIndex.title = `图层层级: ${layerNumber.toFixed(1)}`;
        } else {
            // 文件夹外的图层显示整数（取消.0后缀）
            layerIndex.textContent = Math.floor(layerNumber).toString();
            layerIndex.title = `图层层级: ${Math.floor(layerNumber)}`;
        }
        
        // 图层名称
        const nameSpan = document.createElement('span');
        nameSpan.className = 'layer-name';
        nameSpan.textContent = layer.name;
        
        // 锁定图标
        const lockIcon = document.createElement('span');
        lockIcon.className = 'layer-lock';
        lockIcon.innerHTML = layer.locked ? 
            '<i class="fas fa-lock"></i>' : 
            '<i class="fas fa-unlock"></i>';
        
        // 图层顺序控制
        const orderControls = document.createElement('div');
        orderControls.className = 'layer-order-controls';
        
        // 上移按钮
        const moveUpBtn = document.createElement('button');
        moveUpBtn.className = 'layer-order-btn move-up';
        moveUpBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
        moveUpBtn.title = '上移图层';
        
        // 下移按钮
        const moveDownBtn = document.createElement('button');
        moveDownBtn.className = 'layer-order-btn move-down';
        moveDownBtn.innerHTML = '<i class="fas fa-arrow-down"></i>';
        moveDownBtn.title = '下移图层';
        
        // 根据canvas中的实际层级设置按钮状态
        const canvasObjects = this.canvas.getObjects();
        const currentCanvasIndex = canvasObjects.indexOf(layer);
        
        if (isChild && parentFolderId) {
            // 文件夹内的图层：检查在文件夹内的相对位置
            const folder = this.folders.find(f => f.id === parentFolderId);
            if (folder) {
                const folderLayers = folder.children
                    .map(layerId => this.layers.find(l => l.id === layerId))
                    .filter(l => l)
                    .sort((a, b) => canvasObjects.indexOf(b) - canvasObjects.indexOf(a));
                
                const positionInFolder = folderLayers.indexOf(layer);
                moveUpBtn.disabled = positionInFolder === 0; // 如果是文件夹内最顶层，禁用上移按钮
                moveDownBtn.disabled = positionInFolder === folderLayers.length - 1; // 如果是文件夹内最底层，禁用下移按钮
            }
        } else {
            // 未分组的图层：检查在混合排序中的位置
            const mixedItems = this.getMixedItemsSorted();
            const layerMixedPosition = mixedItems.findIndex(item => 
                item.type === 'layer' && item.item.id === layer.id
            );
            moveUpBtn.disabled = layerMixedPosition === 0; // 如果是混合排序中的第一个位置，禁用上移按钮
            moveDownBtn.disabled = layerMixedPosition === mixedItems.length - 1; // 如果是混合排序中的最后一个位置，禁用下移按钮
        }
        
        orderControls.appendChild(moveUpBtn);
        orderControls.appendChild(moveDownBtn);
        
        // 添加元素到图层项
        layerItem.appendChild(visibilityIcon);
        layerItem.appendChild(layerIndex);
        layerItem.appendChild(nameSpan);
        layerItem.appendChild(lockIcon);
        layerItem.appendChild(orderControls);
        
        // 添加到图层列表
        this.layersListElement.appendChild(layerItem);
        
        // 添加事件监听
        this.addLayerItemEventListeners(layerItem, layer, index);
    }

    // 添加文件夹项事件监听
    addFolderItemEventListeners(folderItem, folder) {
        const folderToggle = folderItem.querySelector('.folder-toggle');
        const folderName = folderItem.querySelector('.folder-name');
        const visibilityIcon = folderItem.querySelector('.folder-visibility');
        const lockIcon = folderItem.querySelector('.folder-lock');
        const upBtn = folderItem.querySelector('.move-up');
        const downBtn = folderItem.querySelector('.move-down');
        
        // 点击文件夹选中
        folderItem.addEventListener('click', (e) => {
            if (e.target.closest('.folder-visibility') || 
                e.target.closest('.folder-lock') || 
                e.target.closest('.folder-toggle') ||
                e.target.closest('.folder-order-controls')) {
                return; // 如果点击的是功能按钮，不选中文件夹
            }
            
            // 清除所有选中状态
            this.clearAllSelection();
            
            // 选中当前文件夹
            folderItem.classList.add('active');
            
            // 清除画布选择
            this.canvas.discardActiveObject();
            this.canvas.renderAll();
        });
        
        // 文件夹展开/折叠
        folderToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleFolder(folder.id);
        });
        
        // 文件夹可见性切换
        visibilityIcon.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleFolderVisibility(folder);
        });
        
        // 文件夹锁定切换
        lockIcon.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleFolderLock(folder);
        });
        
        // 文件夹上移
        upBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.moveFolderUp(folder);
        });
        
        // 文件夹下移
        downBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.moveFolderDown(folder);
        });
        
        // 文件夹名称编辑
        folderName.addEventListener('blur', () => {
            const newName = folderName.textContent.trim();
            if (newName && newName !== folder.name) {
                folder.name = newName;
                console.log(`文件夹重命名为: ${newName}`);
                // 保存状态
                canvasManager.saveState();
            } else if (!newName) {
                // 如果名称为空，恢复原名称
                folderName.textContent = folder.name;
            }
        });
        
        folderName.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                folderName.blur();
            }
            if (e.key === 'Escape') {
                folderName.textContent = folder.name; // 恢复原名称
                folderName.blur();
            }
        });
        
        // 双击文件夹名称进行编辑
        folderName.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            folderName.focus();
            
            // 选中文本
            const range = document.createRange();
            range.selectNodeContents(folderName);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
        });
        
        // 拖拽放置支持
        folderItem.addEventListener('dragover', (e) => {
            // 如果文件夹被锁定，不允许拖拽放置
            if (folder.locked) return;
            
            e.preventDefault();
            folderItem.classList.add('drag-over');
        });
        
        folderItem.addEventListener('dragleave', () => {
            folderItem.classList.remove('drag-over');
        });
        
        folderItem.addEventListener('drop', (e) => {
            // 如果文件夹被锁定，不允许拖拽放置
            if (folder.locked) return;
            
            e.preventDefault();
            folderItem.classList.remove('drag-over');
            
            const layerId = e.dataTransfer.getData('text/plain');
            if (layerId && layerId !== folder.id) {
                this.addLayerToFolder(layerId, folder.id);
            }
        });
        
        // 添加空白区域拖拽支持，用于从文件夹移出图层
        this.layersListElement.addEventListener('dragover', (e) => {
            // 检查是否拖拽到空白区域
            if (e.target === this.layersListElement) {
                e.preventDefault();
            }
        });
        
        this.layersListElement.addEventListener('drop', (e) => {
            // 检查是否拖拽到空白区域
            if (e.target === this.layersListElement) {
                e.preventDefault();
                const layerId = e.dataTransfer.getData('text/plain');
                if (layerId) {
                    this.removeLayerFromFolder(layerId);
                }
            }
        });
    }

    // 为图层项添加事件监听
    addLayerItemEventListeners(layerItem, layer, index) {
        // 使图层项可拖拽
        layerItem.draggable = true;
        
        layerItem.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', layer.id);
            layerItem.classList.add('dragging');
        });
        
        layerItem.addEventListener('dragend', () => {
            layerItem.classList.remove('dragging');
        });
        
        // 点击图层项选中对应对象
        layerItem.addEventListener('click', (e) => {
            if (e.target.closest('.layer-visibility') || 
                e.target.closest('.layer-lock') || 
                e.target.closest('.layer-order-controls')) {
                return; // 如果点击的是可见性、锁定图标或顺序控制按钮，不选中图层
            }
            
            // 如果图层被锁定，不允许选中
            if (layer.locked) return;
            
            // 清除所有选中状态（包括文件夹）
            this.clearAllSelection();
            
            this.canvas.discardActiveObject();
            this.canvas.setActiveObject(layer);
            this.canvas.renderAll();
            
            this.highlightActiveLayer();
        });
        
        // 可见性图标点击事件
        const visibilityIcon = layerItem.querySelector('.layer-visibility');
        visibilityIcon.addEventListener('click', () => {
            this.toggleLayerVisibility(layer);
        });
        
        // 锁定图标点击事件
        const lockIcon = layerItem.querySelector('.layer-lock');
        lockIcon.addEventListener('click', () => {
            this.toggleLayerLock(layer);
        });
        
        // 图层顺序控制按钮事件
        const moveUpBtn = layerItem.querySelector('.move-up');
        const moveDownBtn = layerItem.querySelector('.move-down');
        
        // 上移图层
        if (moveUpBtn) {
            moveUpBtn.addEventListener('click', () => {
                this.moveLayerUp(layer, index);
            });
        }
        
        // 下移图层
        if (moveDownBtn) {
            moveDownBtn.addEventListener('click', () => {
                this.moveLayerDown(layer, index);
            });
        }
        
        // 双击编辑图层名称或从文件夹移除
        layerItem.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            
            // 如果是子图层，双击移除出文件夹
            if (layerItem.classList.contains('layer-child')) {
                this.removeLayerFromFolder(layer.id);
                return;
            }
            
            // 否则编辑图层名称
            const layerNameSpan = layerItem.querySelector('.layer-name');
            layerNameSpan.contentEditable = true;
            layerNameSpan.focus();
            
            // 选中文本
            const range = document.createRange();
            range.selectNodeContents(layerNameSpan);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
        });
        
        // 图层名称编辑完成事件
        const nameSpan = layerItem.querySelector('.layer-name');
        nameSpan.addEventListener('blur', () => {
            nameSpan.contentEditable = false;
            const newName = nameSpan.textContent.trim();
            if (newName && newName !== layer.name) {
                // 更新图层名称
                layer.name = newName;
                layer.set('name', newName);
                
                // 更新图层数组中的名称
                const layerInArray = this.layers.find(l => l.id === layer.id);
                if (layerInArray) {
                    layerInArray.name = newName;
                }
                
                // 保存状态
                canvasManager.saveState();
                console.log(`图层重命名为: ${newName}`);
            } else if (!newName) {
                // 如果名称为空，恢复原名称
                nameSpan.textContent = layer.name;
            }
        });
        
        nameSpan.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                nameSpan.blur();
            }
            if (e.key === 'Escape') {
                nameSpan.textContent = layer.name; // 恢复原名称
                nameSpan.blur();
            }
        });
        
        // 拖拽到空白区域移出文件夹
        layerItem.addEventListener('dragover', (e) => {
            if (layerItem.classList.contains('layer-child')) {
                e.preventDefault();
            }
        });
        
        layerItem.addEventListener('drop', (e) => {
            if (layerItem.classList.contains('layer-child')) {
                e.preventDefault();
                const draggedLayerId = e.dataTransfer.getData('text/plain');
                if (draggedLayerId === layer.id) {
                    this.removeLayerFromFolder(layer.id);
                }
            }
        });
    }

    // 切换图层可见性
    toggleLayerVisibility(layer) {
        layer.visible = !layer.visible;
        layer.set('visible', layer.visible);
        
        // 如果设为不可见，需要从选择中移除
        if (!layer.visible && this.canvas.getActiveObject() === layer) {
            this.canvas.discardActiveObject();
        }
        
        this.canvas.renderAll();
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
    }

    // 切换图层锁定状态
    toggleLayerLock(layer) {
        layer.locked = !layer.locked;
        layer.set('selectable', !layer.locked);
        layer.set('evented', !layer.locked);
        
        // 如果锁定，需要从选择中移除
        if (layer.locked && this.canvas.getActiveObject() === layer) {
            this.canvas.discardActiveObject();
        }
        
        this.canvas.renderAll();
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
    }

    // 切换文件夹可见性
    toggleFolderVisibility(folder) {
        folder.visible = !folder.visible;
        
        // 同时切换文件夹内所有图层的可见性
        folder.children.forEach(layerId => {
            const layer = this.layers.find(l => l.id === layerId);
            if (layer) {
                layer.visible = folder.visible;
                layer.set('visible', layer.visible);
                
                // 如果设为不可见，需要从选择中移除
                if (!layer.visible && this.canvas.getActiveObject() === layer) {
                    this.canvas.discardActiveObject();
                }
            }
        });
        
        this.canvas.renderAll();
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
    }

    // 切换文件夹锁定状态
    toggleFolderLock(folder) {
        folder.locked = !folder.locked;
        
        // 同时切换文件夹内所有图层的锁定状态
        folder.children.forEach(layerId => {
            const layer = this.layers.find(l => l.id === layerId);
            if (layer) {
                layer.locked = folder.locked;
                layer.set('selectable', !layer.locked);
                layer.set('evented', !layer.locked);
                
                // 如果锁定，需要从选择中移除
                if (layer.locked && this.canvas.getActiveObject() === layer) {
                    this.canvas.discardActiveObject();
                }
            }
        });
        
        this.canvas.renderAll();
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
    }

    // 高亮显示当前活动图层
    highlightActiveLayer() {
        const activeObject = this.canvas.getActiveObject();
        if (!activeObject) return;
        
        // 清除所有选中状态（包括文件夹）
        this.clearAllSelection();
        
        // 只高亮当前活动的图层
        const layerItems = this.layersListElement.querySelectorAll('.layer-item');
        layerItems.forEach(item => {
            if (item.dataset.layerId === activeObject.id) {
                item.classList.add('active');
            }
        });
    }

    // 清除活动图层高亮
    clearActiveLayer() {
        const layerItems = this.layersListElement.querySelectorAll('.layer-item');
        layerItems.forEach(item => {
            item.classList.remove('active');
        });
    }
    
    // 清除所有选中状态（包括图层和文件夹）
    clearAllSelection() {
        const allItems = this.layersListElement.querySelectorAll('.layer-item, .folder-item');
        allItems.forEach(item => {
            item.classList.remove('active');
        });
    }

    // 清空所有图层
    clearLayers() {
        this.layers = [];
        this.folders = []; // 清空文件夹数组
        this.nextLayerId = 1; // 重置图层ID计数器
        this.nextFolderId = 1; // 重置文件夹ID计数器
        this.layersListElement.innerHTML = '';
    }
    
    // 上移图层（在画布中提高层级，在图层列表中向上移动）
    moveLayerUp(layer, index) {
        // 如果图层在文件夹中，只在文件夹内移动
        if (layer.parentId) {
            const folder = this.folders.find(f => f.id === layer.parentId);
            if (!folder) return;
            
            const folderLayers = folder.children
                .map(layerId => this.layers.find(l => l.id === layerId))
                .filter(l => l)
                .sort((a, b) => (b.order || 0) - (a.order || 0));
            
            const currentIndex = folderLayers.indexOf(layer);
            
            // 如果已经是文件夹内最顶层，不做任何操作
            if (currentIndex <= 0) return;
            
            // 与上一个图层交换order值
            const prevLayer = folderLayers[currentIndex - 1];
            const tempOrder = layer.order || 0;
            layer.order = prevLayer.order || 0;
            prevLayer.order = tempOrder;
        } else {
            // 未分组图层，使用统一的order排序
            const mixedItems = this.getMixedItemsSorted();
            const currentIndex = mixedItems.findIndex(item => 
                item.type === 'layer' && item.item.id === layer.id
            );
            
            // 如果已经是最顶层，不做任何操作
            if (currentIndex <= 0) return;
            
            // 获取上一个项目
            const prevItem = mixedItems[currentIndex - 1];
            
            // 交换order值
            const tempOrder = layer.order || 0;
            layer.order = prevItem.item.order || 0;
            prevItem.item.order = tempOrder;
        }
        
        // 同步canvas索引与order属性（包含刷新图层列表）
        this.syncCanvasOrder();
        
        // 保存状态
        canvasManager.saveState();
    }
    
    // 下移图层（在画布中降低层级，在图层列表中向下移动）
    moveLayerDown(layer, index) {
        // 如果图层在文件夹中，只在文件夹内移动
        if (layer.parentId) {
            const folder = this.folders.find(f => f.id === layer.parentId);
            if (!folder) return;
            
            const folderLayers = folder.children
                .map(layerId => this.layers.find(l => l.id === layerId))
                .filter(l => l)
                .sort((a, b) => (b.order || 0) - (a.order || 0));
            
            const currentIndex = folderLayers.indexOf(layer);
            
            // 如果已经是文件夹内最底层，不做任何操作
            if (currentIndex >= folderLayers.length - 1) return;
            
            // 与下一个图层交换order值
            const nextLayer = folderLayers[currentIndex + 1];
            const tempOrder = layer.order || 0;
            layer.order = nextLayer.order || 0;
            nextLayer.order = tempOrder;
        } else {
            // 未分组图层，使用统一的order排序
            const mixedItems = this.getMixedItemsSorted();
            const currentIndex = mixedItems.findIndex(item => 
                item.type === 'layer' && item.item.id === layer.id
            );
            
            // 如果已经是最底层，不做任何操作
            if (currentIndex >= mixedItems.length - 1) return;
            
            // 获取下一个项目
            const nextItem = mixedItems[currentIndex + 1];
            
            // 交换order值
            const tempOrder = layer.order || 0;
            layer.order = nextItem.item.order || 0;
            nextItem.item.order = tempOrder;
        }
        
        // 同步canvas索引与order属性（包含刷新图层列表）
        this.syncCanvasOrder();
        
        // 保存状态
        canvasManager.saveState();
    }
    
    // 上移文件夹
    moveFolderUp(folder) {
        // 获取所有混合项目（文件夹和未分组图层）
        const mixedItems = this.getMixedItemsSorted();
        const currentIndex = mixedItems.findIndex(item => 
            item.type === 'folder' && item.item.id === folder.id
        );
        
        // 如果已经是最顶层，不做任何操作
        if (currentIndex <= 0) return;
        
        // 获取上一个项目
        const prevItem = mixedItems[currentIndex - 1];
        
        // 交换order值，与图层移动逻辑保持一致
        const tempOrder = folder.order || 0;
        folder.order = prevItem.item.order || 0;
        prevItem.item.order = tempOrder;
        
        // 更新文件夹内图层的order值
        this.updateFolderChildrenOrder(folder);
        
        // 同步canvas顺序
        this.syncCanvasOrder();
        
        // 刷新图层列表
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
    }
    
    // 下移文件夹
    moveFolderDown(folder) {
        // 获取所有混合项目（文件夹和未分组图层）
        const mixedItems = this.getMixedItemsSorted();
        const currentIndex = mixedItems.findIndex(item => 
            item.type === 'folder' && item.item.id === folder.id
        );
        
        // 如果已经是最底层，不做任何操作
        if (currentIndex >= mixedItems.length - 1) return;
        
        // 获取下一个项目
        const nextItem = mixedItems[currentIndex + 1];
        
        // 交换order值，与图层移动逻辑保持一致
        const tempOrder = folder.order || 0;
        folder.order = nextItem.item.order || 0;
        nextItem.item.order = tempOrder;
        
        // 更新文件夹内图层的order值
        this.updateFolderChildrenOrder(folder);
        
        // 同步canvas顺序
        this.syncCanvasOrder();
        
        // 刷新图层列表
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
    }
    
    // 更新文件夹内图层的order值
    updateFolderChildrenOrder(folder) {
        // 获取文件夹内的所有图层
        const folderLayers = this.layers.filter(layer => layer.parentId === folder.id);
        
        if (folderLayers.length === 0) return;
        
        // 为文件夹内的图层分配新的order值
        // 文件夹内的图层order应该基于文件夹的order值
        const baseOrder = folder.order || 0;
        
        // 按照图层在文件夹内的相对位置分配order值
        // 使用小数来确保文件夹内图层的order值在文件夹order值附近
        folderLayers.forEach((layer, index) => {
            // 为文件夹内的图层分配略小于文件夹order的值
            // 这样可以确保文件夹内的图层在canvas中位于文件夹对应位置
            layer.order = baseOrder - 0.1 - (index * 0.01);
        });
        
        console.log(`更新文件夹 ${folder.name} 内 ${folderLayers.length} 个图层的order值`);
    }
    
    // 获取混合项目并排序的辅助方法
    // 计算小数层级数值
    calculateDecimalLayerIndex(layer, isChild = false, parentFolderId = null) {
        if (!this.canvas) return 1;
        
        const canvasObjects = this.canvas.getObjects();
        const canvasIndex = canvasObjects.indexOf(layer);
        
        if (canvasIndex === -1) return 1;
        
        if (isChild && parentFolderId) {
            // 文件夹内的图层：使用小数表示
            const folder = this.folders.find(f => f.id === parentFolderId);
            if (!folder) return canvasIndex + 1;
            
            // 获取文件夹在混合排序中的位置
            const mixedItems = this.getMixedItemsSorted();
            const folderPosition = mixedItems.findIndex(item => 
                item.type === 'folder' && item.item.id === folder.id
            );
            const folderDisplayIndex = mixedItems.length - folderPosition; // 顶层为最大数值
            
            // 计算文件夹内图层的小数部分（基于canvas实际索引）
            const folderLayers = folder.children
                .map(layerId => this.layers.find(l => l.id === layerId))
                .filter(l => l)
                .sort((a, b) => canvasObjects.indexOf(b) - canvasObjects.indexOf(a)); // 按canvas索引排序
            
            const positionInFolder = folderLayers.indexOf(layer);
            const decimalPart = (folderLayers.length - positionInFolder) / 10; // 小数部分，顶层为最大值
            
            return folderDisplayIndex + decimalPart;
        } else {
            // 未分组图层：使用混合排序位置计算，与文件夹保持一致
            const mixedItems = this.getMixedItemsSorted();
            const layerPosition = mixedItems.findIndex(item => 
                item.type === 'layer' && item.item.id === layer.id
            );
            
            if (layerPosition === -1) {
                return canvasIndex + 1; // 回退到canvas索引
            }
            
            return mixedItems.length - layerPosition; // 顶层为最大数值，与文件夹计算方式一致
        }
    }
    
    getMixedItemsSorted() {
        const mixedItems = [];
        
        // 添加文件夹到混合数组
        this.folders.forEach(folder => {
            mixedItems.push({
                type: 'folder',
                item: folder,
                order: folder.order || 0
            });
        });
        
        // 添加未分组的图层到混合数组
        const ungroupedLayers = this.layers.filter(layer => !layer.parentId);
        
        ungroupedLayers.forEach(layer => {
            mixedItems.push({
                type: 'layer',
                item: layer,
                order: layer.order || 0 // 使用图层的order属性，实现统一排序
            });
        });
        
        // 按order排序，高order值在前（顶部）
        return mixedItems.sort((a, b) => b.order - a.order);
    }
    
    // 同步canvas索引与order属性，确保渲染顺序正确
    syncCanvasOrder() {
        if (!this.canvas) return;
        
        // 创建排序数组，包含所有图层及其有效order值
        const layersWithEffectiveOrder = this.layers.map(layer => {
            let effectiveOrder;
            
            if (layer.parentId) {
                // 文件夹内的图层：基于文件夹order和图层在文件夹内的order
                const folder = this.folders.find(f => f.id === layer.parentId);
                if (folder) {
                    // 获取文件夹内图层的相对位置（基于order属性）
                    const folderLayers = folder.children
                        .map(layerId => this.layers.find(l => l.id === layerId))
                        .filter(l => l)
                        .sort((a, b) => (a.order || 0) - (b.order || 0)); // 按order属性排序，低order在前
                    
                    const positionInFolder = folderLayers.indexOf(layer);
                    
                    // 文件夹内图层的有效order计算：
                    // 基础order = 文件夹order * 1000（确保足够的数值空间）
                    // 加上图层在文件夹内的相对位置
                    effectiveOrder = (folder.order || 0) * 1000 + positionInFolder;
                } else {
                    effectiveOrder = (layer.order || 0) * 1000;
                }
            } else {
                // 独立图层：使用放大的order值确保与文件夹内图层的数值范围兼容
                effectiveOrder = (layer.order || 0) * 1000;
            }
            
            return {
                layer,
                effectiveOrder
            };
        });
        
        // 按有效order排序，order值越小越在底层
        layersWithEffectiveOrder.sort((a, b) => a.effectiveOrder - b.effectiveOrder);
        
        // 重新排列canvas中的对象顺序
        layersWithEffectiveOrder.forEach(({layer}, index) => {
            const objects = this.canvas.getObjects();
            const currentIndex = objects.indexOf(layer);
            if (currentIndex !== -1 && currentIndex !== index) {
                this.canvas.moveTo(layer, index);
            }
        });
        
        this.canvas.renderAll();
        
        // 同步完成后刷新图层列表显示
        this.refreshLayersList();
    }
    
    // 获取选中的图层（支持多选）
    getSelectedLayers() {
        const activeSelection = this.canvas.getActiveObject();
        
        if (!activeSelection) {
            return [];
        }
        
        // 如果是多选对象
        if (activeSelection.type === 'activeSelection') {
            return activeSelection.getObjects();
        }
        
        // 如果是单个对象
        return [activeSelection];
    }
    
    // 复制文件夹
    copyFolder(folderId) {
        const folder = this.folders.find(f => f.id === folderId);
        if (!folder) return false;
        
        // 深度复制文件夹结构
        const copiedFolder = {
            ...folder,
            children: [...folder.children]
        };
        
        // 复制文件夹内的所有图层数据
        const copiedLayers = [];
        folder.children.forEach(layerId => {
            const layer = this.layers.find(l => l.id === layerId);
            if (layer) {
                // 克隆图层对象
                layer.clone((cloned) => {
                    copiedLayers.push({
                        originalId: layerId,
                        clonedObject: cloned,
                        layerData: {
                            name: layer.name,
                            visible: layer.visible,
                            locked: layer.locked
                        }
                    });
                });
            }
        });
        
        this.copiedData = {
            type: 'folder',
            folder: copiedFolder,
            layers: copiedLayers
        };
        
        console.log(`文件夹 "${folder.name}" 已复制`);
        return true;
    }
    
    // 复制单个图层
    copyLayer(layerId) {
        const layer = this.layers.find(l => l.id === layerId);
        if (!layer) return false;
        
        layer.clone((cloned) => {
            this.copiedData = {
                type: 'layer',
                clonedObject: cloned,
                layerData: {
                    name: layer.name,
                    visible: layer.visible,
                    locked: layer.locked,
                    parentId: layer.parentId
                }
            };
            console.log(`图层 "${layer.name}" 已复制`);
        });
        
        return true;
    }
    
    // 粘贴复制的内容
    paste() {
        if (!this.copiedData) {
            console.log('没有复制的内容');
            return false;
        }
        
        if (this.copiedData.type === 'folder') {
            return this.pasteFolder();
        } else if (this.copiedData.type === 'layer') {
            return this.pasteLayer();
        }
        
        return false;
    }
    
    // 粘贴文件夹
    pasteFolder() {
        if (!this.copiedData || this.copiedData.type !== 'folder') {
            return false;
        }
        
        const originalFolder = this.copiedData.folder;
        const copiedLayers = this.copiedData.layers;
        
        // 创建新文件夹
        const newFolderId = `folder_${this.nextFolderId++}`;
        const newFolder = {
            ...originalFolder,
            id: newFolderId,
            name: `${originalFolder.name} 副本`,
            children: []
        };
        
        this.folders.push(newFolder);
        
        // 粘贴文件夹内的图层
        const layerIdMapping = {}; // 原始ID到新ID的映射
        
        copiedLayers.forEach(layerInfo => {
            const newLayerId = `layer_${this.nextLayerId++}`;
            layerIdMapping[layerInfo.originalId] = newLayerId;
            
            // 克隆图层对象
            layerInfo.clonedObject.clone((cloned) => {
                cloned.set({
                    id: newLayerId,
                    name: `${layerInfo.layerData.name} 副本`,
                    left: cloned.left + 20,
                    top: cloned.top + 20,
                    visible: layerInfo.layerData.visible,
                    locked: layerInfo.layerData.locked,
                    parentId: newFolderId
                });
                
                // 添加到画布
                this.canvas.add(cloned);
                
                // 添加到图层数组
                this.layers.push(cloned);
                
                // 添加到新文件夹
                newFolder.children.push(newLayerId);
            });
        });
        
        // 刷新图层列表
        this.refreshLayersList();
        
        // 保存状态
        canvasManager.saveState();
        
        console.log(`文件夹 "${newFolder.name}" 已粘贴`);
        return true;
    }
    
    // 粘贴单个图层
    pasteLayer() {
        if (!this.copiedData || this.copiedData.type !== 'layer') {
            return false;
        }
        
        const layerData = this.copiedData.layerData;
        
        // 克隆图层对象
        this.copiedData.clonedObject.clone((cloned) => {
            const newLayerId = `layer_${this.nextLayerId++}`;
            
            cloned.set({
                id: newLayerId,
                name: `${layerData.name} 副本`,
                left: cloned.left + 20,
                top: cloned.top + 20,
                visible: layerData.visible,
                locked: layerData.locked,
                parentId: layerData.parentId
            });
            
            // 添加到画布
            this.canvas.add(cloned);
            this.canvas.setActiveObject(cloned);
            this.canvas.renderAll();
            
            // 添加到图层数组
            this.layers.push(cloned);
            
            // 如果有父文件夹，添加到文件夹中
            if (layerData.parentId) {
                const parentFolder = this.folders.find(f => f.id === layerData.parentId);
                if (parentFolder) {
                    parentFolder.children.push(newLayerId);
                }
            }
            
            // 刷新图层列表
            this.refreshLayersList();
            
            // 保存状态
            canvasManager.saveState();
            
            console.log(`图层 "${cloned.name}" 已粘贴`);
        });
        
        return true;
    }
}

// 创建图层管理器实例
const layerManager = new LayerManager();