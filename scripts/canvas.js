/**
 * canvas.js - 画布管理模块
 * 负责初始化画布、管理画布状态和基本操作
 */

// 画布管理类
class CanvasManager {
    constructor() {
        this.canvas = null;
        this.history = [];
        this.historyIndex = -1;
        // 移除撤销操作数量限制，允许无限撤销
        // this.maxHistorySteps = 30;
        this.canvasState = {
            width: 800,
            height: 600,
            backgroundColor: '#ffffff',
            zoom: 1.0,
            panX: null,
            panY: null
        };
        this.selectedObject = null;
        this.isDraggingCanvas = false;
        this.lastPosX = 0;
        this.lastPosY = 0;
    }

    // 初始化画布
    initialize() {
        // 创建Fabric.js画布
        this.canvas = new fabric.Canvas('canvas', {
            width: this.canvasState.width,
            height: this.canvasState.height,
            backgroundColor: this.canvasState.backgroundColor,
            preserveObjectStacking: true
        });

        // 设置画布事件监听
        this.setupEventListeners();

        // 注意：初始状态将在layerManager初始化后保存
        
        return this.canvas;
    }

    // 设置画布事件监听
    setupEventListeners() {
        // 对象选中事件
        this.canvas.on('selection:created', (e) => {
            this.selectedObject = e.selected[0];
            this.updatePropertiesPanel();
            layerManager.highlightActiveLayer();
        });

        this.canvas.on('selection:updated', (e) => {
            this.selectedObject = e.selected[0];
            this.updatePropertiesPanel();
            layerManager.highlightActiveLayer();
        });

        this.canvas.on('selection:cleared', () => {
            this.selectedObject = null;
            this.updatePropertiesPanel();
            layerManager.clearActiveLayer();
        });

        // 对象修改后保存状态
        this.canvas.on('object:modified', () => {
            this.saveState();
        });
        
        // 对象缩放时处理，避免线条粗细变化
        this.canvas.on('object:scaling', (e) => {
            const obj = e.target;
            this.handleObjectScaling(obj);
        });
        
        // 对象缩放完成后处理
        this.canvas.on('object:scaled', (e) => {
            const obj = e.target;
            this.normalizeObjectTransform(obj);
        });

        // 监听键盘事件
        document.addEventListener('keydown', (e) => {
            // Ctrl+Z: 撤销
            if (e.ctrlKey && e.key === 'z') {
                e.preventDefault();
                this.undo();
            }
            // Ctrl+Y: 重做
            else if (e.ctrlKey && e.key === 'y') {
                e.preventDefault();
                this.redo();
            }
            // Delete: 删除选中对象
            else if (e.key === 'Delete') {
                this.deleteSelectedObject();
            }
            // 空格键切换到画布拖动模式
            else if (e.key === ' ' && !this.isDraggingCanvas) {
                document.body.style.cursor = 'grab';
                this.canvas.defaultCursor = 'grab';
                this.canvas.hoverCursor = 'grab';
                this.previousDrawingMode = this.drawingMode;
                this.drawingMode = 'pan';
            }
        });
        
        // 键盘释放事件
        document.addEventListener('keyup', (e) => {
            // 空格键释放，恢复之前的模式
            if (e.key === ' ') {
                document.body.style.cursor = 'default';
                this.canvas.defaultCursor = 'default';
                this.canvas.hoverCursor = 'move';
                if (this.previousDrawingMode) {
                    this.drawingMode = this.previousDrawingMode;
                    this.previousDrawingMode = null;
                }
            }
        });
        
        // 画布拖动事件
        this.canvas.on('mouse:down', (opt) => {
            // 检查是否是形状工具激活状态，如果是则不处理画布拖动
            const shapeToolBtn = document.getElementById('shape-tool');
            if (shapeToolBtn && shapeToolBtn.classList.contains('active')) {
                return; // 形状工具激活时，不处理画布拖动事件
            }
            
            if (this.drawingMode === 'pan' || this.drawingMode === 'move') {
                this.isDraggingCanvas = true;
                this.canvas.selection = false;
                this.canvas.defaultCursor = 'grabbing';
                this.canvas.hoverCursor = 'grabbing';
                document.body.style.cursor = 'grabbing';
                
                const evt = opt.e;
                this.lastPosX = evt.clientX;
                this.lastPosY = evt.clientY;
            }
        });
        
        this.canvas.on('mouse:move', (opt) => {
            if (this.isDraggingCanvas) {
                const evt = opt.e;
                const deltaX = evt.clientX - this.lastPosX;
                const deltaY = evt.clientY - this.lastPosY;
                
                this.lastPosX = evt.clientX;
                this.lastPosY = evt.clientY;
                
                // 更新画布位置
                this.canvasState.panX += deltaX;
                this.canvasState.panY += deltaY;
                
                // 应用新位置
                const canvasEl = document.getElementById('canvas');
                const innerCanvasContainer = canvasEl.parentElement;
                innerCanvasContainer.style.left = `${this.canvasState.panX}px`;
                innerCanvasContainer.style.top = `${this.canvasState.panY}px`;
            }
        });
        
        this.canvas.on('mouse:up', () => {
            if (this.isDraggingCanvas) {
                this.isDraggingCanvas = false;
                this.canvas.selection = true;
                this.canvas.defaultCursor = 'default';
                this.canvas.hoverCursor = 'move';
                document.body.style.cursor = 'default';
                
                // 如果空格键仍然按下或处于移动模式，保持grab光标
                if (this.drawingMode === 'pan' || this.drawingMode === 'move') {
                    this.canvas.defaultCursor = 'grab';
                    this.canvas.hoverCursor = 'grab';
                    document.body.style.cursor = 'grab';
                }
            }
        });
        
        // 鼠标滚轮缩放
        const outerCanvasContainer = document.querySelector('.canvas-container');
        outerCanvasContainer.addEventListener('wheel', (e) => {
            e.preventDefault();
            
            // 确定缩放方向和缩放因子
            const delta = e.deltaY;
            let zoom = this.canvasState.zoom;
            
            // 向下滚动，缩小；向上滚动，放大
            if (delta > 0) {
                zoom *= 0.95; // 缩小5%
            } else {
                zoom *= 1.05; // 放大5%
            }
            
            // 限制缩放范围
            zoom = Math.min(Math.max(0.1, zoom), 5.0);
            
            // 应用缩放
            this.setZoom(zoom);
            
            // 更新缩放滑块
            const canvasZoomInput = document.getElementById('canvas-zoom');
            const zoomValueSpan = document.getElementById('zoom-value');
            if (canvasZoomInput && zoomValueSpan) {
                canvasZoomInput.value = Math.round(zoom * 100);
                zoomValueSpan.textContent = `${Math.round(zoom * 100)}%`;
            }
        });

        // 窗口大小改变时调整画布容器
        window.addEventListener('resize', () => {
            this.resizeCanvasContainer();
        });

        // 初始调整画布容器大小
        this.resizeCanvasContainer();
        
        // 画布尺寸调整
        const canvasWidthInput = document.getElementById('canvas-width');
        const canvasHeightInput = document.getElementById('canvas-height');
        const applyCanvasSizeBtn = document.getElementById('apply-canvas-size');
        
        if (canvasWidthInput && canvasHeightInput && applyCanvasSizeBtn) {
            // 设置初始值
            canvasWidthInput.value = this.canvasState.width;
            canvasHeightInput.value = this.canvasState.height;
            
            // 应用尺寸按钮点击事件
            applyCanvasSizeBtn.addEventListener('click', () => {
                const width = parseInt(canvasWidthInput.value);
                const height = parseInt(canvasHeightInput.value);
                
                if (width >= 100 && width <= 3000 && height >= 100 && height <= 3000) {
                    this.resizeCanvas(width, height);
                }
            });
        }
        
        // 画布缩放
        const canvasZoomInput = document.getElementById('canvas-zoom');
        const zoomValueSpan = document.getElementById('zoom-value');
        
        if (canvasZoomInput && zoomValueSpan) {
            // 设置初始值
            canvasZoomInput.value = this.canvasState.zoom * 100;
            zoomValueSpan.textContent = `${Math.round(this.canvasState.zoom * 100)}%`;
            
            // 缩放滑块事件
            canvasZoomInput.addEventListener('input', () => {
                const zoomPercent = parseInt(canvasZoomInput.value);
                const zoomFactor = zoomPercent / 100;
                
                this.setZoom(zoomFactor);
                zoomValueSpan.textContent = `${zoomPercent}%`;
            });
        }
        
        // 线条宽度最大值设置
        const maxStrokeWidthInput = document.getElementById('max-stroke-width');
        const applyMaxStrokeWidthBtn = document.getElementById('apply-max-stroke-width');
        
        if (maxStrokeWidthInput && applyMaxStrokeWidthBtn) {
            applyMaxStrokeWidthBtn.addEventListener('click', () => {
                const maxWidth = parseInt(maxStrokeWidthInput.value);
                if (maxWidth >= 10 && maxWidth <= 100) {
                    const strokeWidthInput = document.getElementById('stroke-width');
                    if (strokeWidthInput) {
                        strokeWidthInput.max = maxWidth;
                        // 如果当前值超过新的最大值，调整到最大值
                        if (parseInt(strokeWidthInput.value) > maxWidth) {
                            strokeWidthInput.value = maxWidth;
                            document.getElementById('stroke-width-value').textContent = maxWidth;
                            // 如果有选中对象，也更新其线条宽度
                            if (this.selectedObject) {
                                this.selectedObject.strokeWidth = maxWidth;
                                // 同时更新originalStrokeWidth，确保缩放时保持正确的线条宽度
                                this.selectedObject.originalStrokeWidth = maxWidth;
                                this.canvas.renderAll();
                                this.saveState();
                            }
                        }
                    }
                }
            });
        }
    }

    // 调整画布容器大小
    resizeCanvasContainer() {
        const outerCanvasContainer = document.querySelector('.canvas-container');
        if (!outerCanvasContainer) return;
        
        // 获取内层canvas-container（由fabric.js创建的）
        const canvasEl = document.getElementById('canvas');
        const innerCanvasContainer = canvasEl.parentElement;
        
        // 设置内层canvas-container的样式，使其可以移动和缩放
        innerCanvasContainer.style.position = 'absolute';
        innerCanvasContainer.style.transformOrigin = 'center center';
        
        // 保持画布居中
        const containerWidth = outerCanvasContainer.clientWidth;
        const containerHeight = outerCanvasContainer.clientHeight;
        
        // 如果没有设置过位置，则居中显示
        if (!this.canvasState.panX && !this.canvasState.panY) {
            this.canvasState.panX = (containerWidth - this.canvasState.width) / 2;
            this.canvasState.panY = (containerHeight - this.canvasState.height) / 2;
        }
        
        // 应用位置
        innerCanvasContainer.style.left = `${this.canvasState.panX}px`;
        innerCanvasContainer.style.top = `${this.canvasState.panY}px`;
    }

    // 更新属性面板
    updatePropertiesPanel() {
        const strokeColorInput = document.getElementById('stroke-color');
        const fillColorInput = document.getElementById('fill-color');
        const strokeWidthInput = document.getElementById('stroke-width');
        const strokeWidthValue = document.getElementById('stroke-width-value');
        const strokeOpacityInput = document.getElementById('stroke-opacity');
        const strokeOpacityValue = document.getElementById('stroke-opacity-value');
        const fillOpacityInput = document.getElementById('fill-opacity');
        const fillOpacityValue = document.getElementById('fill-opacity-value');
        const borderRadiusInput = document.getElementById('border-radius');
        const borderRadiusValue = document.getElementById('border-radius-value');

        if (this.selectedObject) {
            // 更新颜色输入
            // 处理可能的RGBA颜色格式
            let strokeColor = this.selectedObject.stroke || '#000000';
            let fillColor = this.selectedObject.fill || '#ffffff';
            
            // 如果是RGBA格式，转换为十六进制
            if (typeof strokeColor === 'string' && strokeColor.startsWith('rgba')) {
                strokeColor = this.rgbaToHex(strokeColor);
            }
            if (typeof fillColor === 'string' && fillColor.startsWith('rgba')) {
                fillColor = this.rgbaToHex(fillColor);
            }
            
            // 强制更新颜色输入框
            if (strokeColorInput) {
                strokeColorInput.value = strokeColor;
                strokeColorInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
            if (fillColorInput) {
                fillColorInput.value = fillColor;
                fillColorInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
            
            // 更新线条宽度
            const strokeWidth = this.selectedObject.strokeWidth || 1;
            strokeWidthInput.value = strokeWidth;
            strokeWidthValue.textContent = strokeWidth;
            
            // 更新透明度
            // Fabric.js中透明度可能存储在不同的属性中
            let strokeOpacity = 1;
            let fillOpacity = 1;
            
            // 检查各种可能的透明度属性
            if (this.selectedObject.strokeOpacity !== undefined) {
                strokeOpacity = this.selectedObject.strokeOpacity;
            } else if (this.selectedObject.opacity !== undefined) {
                strokeOpacity = this.selectedObject.opacity;
            }
            
            if (this.selectedObject.fillOpacity !== undefined) {
                fillOpacity = this.selectedObject.fillOpacity;
            } else if (this.selectedObject.opacity !== undefined) {
                fillOpacity = this.selectedObject.opacity;
            }
            
            // 从RGBA颜色中提取透明度
            if (typeof this.selectedObject.stroke === 'string' && this.selectedObject.stroke.includes('rgba')) {
                const match = this.selectedObject.stroke.match(/rgba?\([^,]+,[^,]+,[^,]+,([^)]+)\)/);
                if (match) {
                    strokeOpacity = parseFloat(match[1]);
                }
            }
            
            if (typeof this.selectedObject.fill === 'string' && this.selectedObject.fill.includes('rgba')) {
                const match = this.selectedObject.fill.match(/rgba?\([^,]+,[^,]+,[^,]+,([^)]+)\)/);
                if (match) {
                    fillOpacity = parseFloat(match[1]);
                }
            }
            
            strokeOpacityInput.value = strokeOpacity;
            strokeOpacityValue.textContent = Math.round(strokeOpacity * 100) + '%';
            
            fillOpacityInput.value = fillOpacity;
            fillOpacityValue.textContent = Math.round(fillOpacity * 100) + '%';
            
            // 更新圆角大小（仅对矩形有效）
            if (this.selectedObject.type === 'rect') {
                const borderRadius = this.selectedObject.rx || 0;
                // 计算圆角的最大值：矩形宽度和高度中较小值的一半
                const rectWidth = this.selectedObject.width * this.selectedObject.scaleX;
                const rectHeight = this.selectedObject.height * this.selectedObject.scaleY;
                const maxRadius = Math.floor(Math.min(rectWidth, rectHeight) / 2);
                
                // 动态设置滑块的最大值
                borderRadiusInput.max = Math.max(maxRadius, 1); // 确保最小值为1
                
                // 如果当前圆角值超过最大值，则调整为最大值
                const adjustedRadius = Math.min(borderRadius, maxRadius);
                borderRadiusInput.value = adjustedRadius;
                borderRadiusValue.textContent = adjustedRadius;
                
                // 如果圆角值被调整了，更新对象
                if (adjustedRadius !== borderRadius) {
                    this.selectedObject.set({
                        rx: adjustedRadius,
                        ry: adjustedRadius
                    });
                    this.canvas.renderAll();
                }
            } else {
                // 非矩形对象，重置圆角值和最大值
                borderRadiusInput.max = 50; // 恢复默认最大值
                borderRadiusInput.value = 0;
                borderRadiusValue.textContent = 0;
            }
            
            // 强制触发透明度滑块的更新事件
            strokeOpacityInput.dispatchEvent(new Event('input', { bubbles: true }));
            fillOpacityInput.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
            // 当没有选中对象时，不重置属性面板的值
            // 保持用户当前设置的值，这样在绘制新对象时会使用用户设置的属性
            // 只在必要时更新显示值，不改变输入框的值
            
            // 对于圆角，如果不是矩形工具，可以重置为0
            const currentTool = toolManager ? toolManager.currentTool : null;
            const currentShapeType = shapeManager ? shapeManager.currentShapeType : null;
            
            if (currentTool !== 'shape' || currentShapeType !== 'rect') {
                borderRadiusInput.value = 0;
                borderRadiusValue.textContent = 0;
            }
        }
    }

    // 处理对象缩放时的变换
    handleObjectScaling(obj) {
        // 对于线条，保持strokeWidth不变
        if (obj.type === 'line') {
            const originalStrokeWidth = obj.originalStrokeWidth || obj.strokeWidth;
            obj.set('strokeWidth', originalStrokeWidth);
        }
        
        // 对于路径，保持strokeWidth不变
        if (obj.type === 'path') {
            const originalStrokeWidth = obj.originalStrokeWidth || obj.strokeWidth;
            obj.set('strokeWidth', originalStrokeWidth);
        }
        
        // 对于矩形，检查并调整圆角值
        if (obj.type === 'rect' && (obj.rx || obj.ry)) {
            const rectWidth = obj.width * obj.scaleX;
            const rectHeight = obj.height * obj.scaleY;
            const maxRadius = Math.floor(Math.min(rectWidth, rectHeight) / 2);
            const currentRadius = obj.rx || 0;
            
            // 如果当前圆角值超过了新的最大值，则调整圆角
            if (currentRadius > maxRadius) {
                obj.set({
                    rx: maxRadius,
                    ry: maxRadius
                });
            }
        }
        
        // 对于圆形，强制等比例缩放以保持圆形
        if (obj.type === 'circle') {
            const avgScale = (obj.scaleX + obj.scaleY) / 2;
            obj.set({
                scaleX: avgScale,
                scaleY: avgScale
            });
        }
        
        // 对于文字对象，强制等比例缩放
        if (obj.type === 'i-text' || obj.type === 'text') {
            const avgScale = (obj.scaleX + obj.scaleY) / 2;
            obj.set({
                scaleX: avgScale,
                scaleY: avgScale
            });
        }
        
        // 对于表格，保持内部单元格线条粗细不变
        if (obj.isTable && obj.getObjects) {
            obj.getObjects().forEach(cell => {
                if (cell.getObjects) {
                    cell.getObjects().forEach(cellObj => {
                        if (cellObj.type === 'rect' && cellObj.originalStrokeWidth) {
                            cellObj.set('strokeWidth', cellObj.originalStrokeWidth);
                        }
                    });
                }
            });
        }
    }
    
    // 标准化对象变换，将缩放转换为实际尺寸
    normalizeObjectTransform(obj) {
        if (!obj) return;
        
        // 保存原始strokeWidth
        if (!obj.originalStrokeWidth && obj.strokeWidth) {
            obj.originalStrokeWidth = obj.strokeWidth;
        }
        
        const scaleX = obj.scaleX;
        const scaleY = obj.scaleY;
        
        // 对于不同类型的对象采用不同的处理方式
        if (obj.type === 'rect') {
            // 矩形：调整实际尺寸
            obj.set({
                width: obj.width * scaleX,
                height: obj.height * scaleY,
                scaleX: 1,
                scaleY: 1
            });
        } else if (obj.type === 'circle') {
            // 圆形：调整半径，取缩放的平均值
            const avgScale = (scaleX + scaleY) / 2;
            obj.set({
                radius: obj.radius * avgScale,
                scaleX: 1,
                scaleY: 1
            });
        } else if (obj.type === 'ellipse') {
            // 椭圆：调整rx和ry
            obj.set({
                rx: obj.rx * scaleX,
                ry: obj.ry * scaleY,
                scaleX: 1,
                scaleY: 1
            });
        } else if (obj.type === 'triangle') {
            // 三角形：调整实际尺寸
            obj.set({
                width: obj.width * scaleX,
                height: obj.height * scaleY,
                scaleX: 1,
                scaleY: 1
            });
        } else if (obj.type === 'line') {
            // 线条：保持缩放状态但确保线宽不变
            // 使用strokeUniform属性让线宽不受缩放影响
            obj.set({
                strokeUniform: true,
                strokeWidth: obj.originalStrokeWidth || obj.strokeWidth
            })
        } else if (obj.type === 'path') {
            // 路径：保持缩放，因为路径数据复杂
            // 对于五角星等特殊路径，保持缩放效果
            // 不重置scaleX和scaleY
        } else if (obj.type === 'i-text' || obj.type === 'text') {
            // 文本：调整字体大小，使用平均缩放值保持等比例
            const avgScale = (scaleX + scaleY) / 2;
            obj.set({
                fontSize: obj.fontSize * avgScale,
                scaleX: 1,
                scaleY: 1
            });
        } else if (obj.type === 'image') {
            // 图片：保持缩放效果，让Fabric.js自动处理
            // 不重置scaleX和scaleY，保持简单的缩放
        }
        
        // 重新计算对象坐标
        obj.setCoords();
        this.canvas.renderAll();
    }

    // 应用属性更改到选中对象（不保存状态，用于拖动过程中的实时更新）
    applyPropertiesWithoutSave() {
        if (!this.selectedObject) return;

        const strokeColor = document.getElementById('stroke-color').value;
        const fillColor = document.getElementById('fill-color').value;
        const strokeOpacity = parseFloat(document.getElementById('stroke-opacity').value);
        const fillOpacity = parseFloat(document.getElementById('fill-opacity').value);
        const strokeWidth = parseInt(document.getElementById('stroke-width').value);
        const borderRadius = parseInt(document.getElementById('border-radius').value);
        
        // 将颜色转换为RGBA格式以支持透明度
        const strokeColorRGBA = this.hexToRgba(strokeColor, strokeOpacity);
        const fillColorRGBA = this.hexToRgba(fillColor, fillOpacity);

        const properties = {
            stroke: strokeColorRGBA,
            fill: fillColorRGBA,
            strokeWidth: strokeWidth
        };
        
        // 如果选中的对象是矩形，应用圆角属性
        if (this.selectedObject.type === 'rect') {
            properties.rx = borderRadius;
            properties.ry = borderRadius;
        }

        this.selectedObject.set(properties);
        
        // 同时更新originalStrokeWidth，确保缩放时保持正确的线条宽度
        this.selectedObject.originalStrokeWidth = strokeWidth;

        this.canvas.renderAll();
    }

    // 应用属性更改到选中对象（保存状态，用于最终确认）
    applyProperties() {
        this.applyPropertiesWithoutSave();
        this.saveState();
    }

    // 删除选中对象
    deleteSelectedObject() {
        if (!this.selectedObject) return;

        // 获取对象的ID以便从图层列表中删除
        const objectId = this.selectedObject.id;
        
        // 从画布中移除对象
        this.canvas.remove(this.selectedObject);
        this.selectedObject = null;
        
        // 从图层列表中移除
        if (layerManager) {
            layerManager.removeLayer(objectId);
        }
        
        this.canvas.renderAll();
        this.saveState();
    }

    // 保存当前状态到历史记录
    saveState() {
        // 如果当前不是最新状态，删除之后的历史记录
        if (this.historyIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.historyIndex + 1);
        }

        // 保存当前画布状态的JSON表示，包括文件夹信息
        const canvasJson = this.canvas.toJSON(['id', 'name', 'locked', 'visible']);
        const state = {
            canvas: canvasJson,
            folders: layerManager ? layerManager.folders.map(folder => ({...folder})) : [],
            layers: layerManager ? layerManager.layers.map(layer => ({
                id: layer.id,
                name: layer.name,
                parentId: layer.parentId || null,
                visible: layer.visible,
                locked: layer.locked,
                order: layer.order || 0  // 保存图层的order属性
            })) : [],
            nextLayerId: layerManager ? layerManager.nextLayerId : 1,
            nextFolderId: layerManager ? layerManager.nextFolderId : 1
        };
        
        this.history.push(state);
        
        // 移除历史记录长度限制，允许无限撤销
        this.historyIndex++;

        // 更新撤销/重做按钮状态
        this.updateUndoRedoButtons();
    }

    // 撤销操作
    undo() {
        if (this.historyIndex <= 0) return;

        this.historyIndex--;
        this.loadState(this.history[this.historyIndex]);
        this.updateUndoRedoButtons();
    }

    // 重做操作
    redo() {
        if (this.historyIndex >= this.history.length - 1) return;

        this.historyIndex++;
        this.loadState(this.history[this.historyIndex]);
        this.updateUndoRedoButtons();
    }

    // 从JSON加载状态
    loadState(state) {
        // 清除当前选择
        this.canvas.discardActiveObject();
        
        // 兼容旧版本的历史记录格式
        const canvasJson = state.canvas || state;
        
        // 加载新状态
        this.canvas.loadFromJSON(canvasJson, () => {
            this.canvas.renderAll();
            
            // 恢复当前工具模式下的对象状态
            this.restoreObjectStatesForCurrentTool();
            
            // 恢复文件夹和图层信息
            if (layerManager && state.folders !== undefined) {
                layerManager.folders = state.folders.map(folder => ({...folder}));
                layerManager.nextFolderId = state.nextFolderId || 1;
                layerManager.nextLayerId = state.nextLayerId || 1;
                
                // 先清空所有文件夹的children数组
                layerManager.folders.forEach(folder => {
                    folder.children = [];
                });
                
                // 重建图层数组，关联画布对象
                layerManager.layers = [];
                this.canvas.forEachObject(obj => {
                    const layerInfo = state.layers.find(l => l.id === obj.id);
                    if (layerInfo) {
                        obj.parentId = layerInfo.parentId;
                        obj.visible = layerInfo.visible;
                        obj.locked = layerInfo.locked;
                        obj.name = layerInfo.name;
                        obj.order = layerInfo.order || 0;  // 恢复图层的order属性
                        
                        // 如果图层有父文件夹，将其添加到文件夹的children中
                        if (obj.parentId) {
                            const parentFolder = layerManager.folders.find(f => f.id === obj.parentId);
                            if (parentFolder) {
                                parentFolder.children.push(obj.id);
                            }
                        }
                    }
                    layerManager.layers.push(obj);
                });
                
                // 恢复状态后同步canvas顺序（包含刷新图层列表）
                layerManager.syncCanvasOrder();
            } else if (layerManager) {
                // 如果没有文件夹信息，只更新图层列表
                layerManager.refreshLayersList();
            }
        });
    }
    
    // 根据当前工具模式恢复对象状态
    restoreObjectStatesForCurrentTool() {
        if (!toolManager) return;
        
        const currentTool = toolManager.currentTool;
        
        this.canvas.forEachObject(obj => {
            switch (currentTool) {
                case 'select':
                    // 选择工具：根据锁定状态设置可选择性
                    obj.selectable = !obj.locked;
                    obj.evented = !obj.locked;
                    break;
                case 'shape':
                    // 形状工具：所有对象不可选择，防止拖动
                    obj.selectable = false;
                    obj.evented = false;
                    break;
                case 'move':
                case 'draw':
                case 'text':
                case 'image':
                    // 其他工具：禁用选择
                    obj.selectable = false;
                    obj.evented = true; // 保持事件响应以支持某些交互
                    break;
                default:
                    // 默认状态
                    obj.selectable = !obj.locked;
                    obj.evented = !obj.locked;
                    break;
            }
        });
    }

    // 更新撤销/重做按钮状态
    updateUndoRedoButtons() {
        const undoBtn = document.getElementById('undo');
        const redoBtn = document.getElementById('redo');

        if (undoBtn) {
            undoBtn.disabled = this.historyIndex <= 0;
            undoBtn.classList.toggle('disabled', this.historyIndex <= 0);
        }

        if (redoBtn) {
            redoBtn.disabled = this.historyIndex >= this.history.length - 1;
            redoBtn.classList.toggle('disabled', this.historyIndex >= this.history.length - 1);
        }
    }

    // 调整画布大小
    resizeCanvas(width, height) {
        this.canvasState.width = width;
        this.canvasState.height = height;
        
        this.canvas.setDimensions({
            width: width,
            height: height
        });
        
        this.resizeCanvasContainer();
        this.saveState();
    }
    
    // 设置画布缩放
    setZoom(zoomFactor, point) {
        // 保存当前缩放比例
        this.canvasState.zoom = zoomFactor;
        
        // 获取内层canvas-container
        const canvasEl = document.getElementById('canvas');
        const innerCanvasContainer = canvasEl.parentElement;
        
        // 应用CSS缩放，不改变画布像素大小
        innerCanvasContainer.style.transform = `scale(${zoomFactor})`;
        
        // 更新画布容器
        this.resizeCanvasContainer();
    }

    // 清空画布
    clearCanvas() {
        this.canvas.clear();
        
        // 清空图层列表
        if (layerManager) {
            layerManager.clearLayers();
        }
        
        // 重置历史记录
        this.history = [];
        this.historyIndex = -1;
        
        // 保存初始状态
        this.saveState();
    }

    // 获取画布数据URL
    toDataURL(format = 'png', quality = 1.0) {
        return this.canvas.toDataURL({
            format: format,
            quality: quality
        });
    }
    
    // 将十六进制颜色转换为RGBA格式
    hexToRgba(hex, opacity) {
        // 移除#号
        hex = hex.replace('#', '');
        
        // 解析RGB值
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        
        return `rgba(${r}, ${g}, ${b}, ${opacity})`;
    }
    
    // 将RGBA颜色转换为十六进制格式
    rgbaToHex(rgba) {
        // 解析rgba(r, g, b, a)格式
        const match = rgba.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!match) return rgba; // 如果不是rgba格式，返回原值
        
        const r = parseInt(match[1]);
        const g = parseInt(match[2]);
        const b = parseInt(match[3]);
        
        // 转换为十六进制
        const toHex = (n) => {
            const hex = n.toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        };
        
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }
}

// 创建画布管理器实例
const canvasManager = new CanvasManager();