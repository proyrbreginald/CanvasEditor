/**
 * tools.js - 工具管理模块
 * 负责处理各种工具的切换和操作
 */

class ToolManager {
    constructor() {
        this.canvas = null;
        this.currentTool = 'select';
        this.isDrawing = false;
        this.drawingPath = null;
        this.drawingSettings = {
            color: '#000000',
            width: 2
        };
    }

    // 初始化工具管理器
    initialize(canvas) {
        this.canvas = canvas;
        this.setupEventListeners();
        return this;
    }

    // 设置事件监听
    setupEventListeners() {
        // 工具按钮点击事件
        const toolButtons = document.querySelectorAll('.tool-btn');
        toolButtons.forEach(button => {
            button.addEventListener('click', () => {
                const toolId = button.id;
                const toolName = toolId.replace('-tool', '');
                this.setCurrentTool(toolName);
                
                // 更新按钮状态
                toolButtons.forEach(btn => btn.classList.remove('active'));
                button.classList.add('active');
                
                // 显示/隐藏形状面板
                const shapesPanel = document.querySelector('.shapes-panel');
                if (shapesPanel) {
                    shapesPanel.style.display = toolName === 'shape' ? 'block' : 'none';
                }
                
                // 显示/隐藏表格面板
                const tablePanel = document.querySelector('.table-panel');
                if (tablePanel) {
                    tablePanel.style.display = toolName === 'table' ? 'block' : 'none';
                }
            });
        });

        // 属性变更事件
        document.getElementById('stroke-color').addEventListener('change', () => {
            this.updateDrawingSettings();
            canvasManager.applyProperties();
        });
        
        document.getElementById('fill-color').addEventListener('change', () => {
            canvasManager.applyProperties();
        });
        
        document.getElementById('stroke-width').addEventListener('input', (e) => {
            document.getElementById('stroke-width-value').textContent = e.target.value;
            this.updateDrawingSettings();
            canvasManager.applyPropertiesWithoutSave(); // 拖动过程中只更新视觉效果，不保存状态
        });
        
        document.getElementById('stroke-width').addEventListener('change', (e) => {
            canvasManager.applyProperties(); // 鼠标释放时保存状态
        });
        
        // 透明度滑块事件
        document.getElementById('stroke-opacity').addEventListener('input', (e) => {
            document.getElementById('stroke-opacity-value').textContent = Math.round(e.target.value * 100) + '%';
            this.updateDrawingSettings();
            canvasManager.applyPropertiesWithoutSave(); // 拖动过程中只更新视觉效果，不保存状态
        });
        
        document.getElementById('stroke-opacity').addEventListener('change', (e) => {
            canvasManager.applyProperties(); // 鼠标释放时保存状态
        });
        
        document.getElementById('fill-opacity').addEventListener('input', (e) => {
            document.getElementById('fill-opacity-value').textContent = Math.round(e.target.value * 100) + '%';
            canvasManager.applyPropertiesWithoutSave(); // 拖动过程中只更新视觉效果，不保存状态
        });
        
        document.getElementById('fill-opacity').addEventListener('change', (e) => {
            canvasManager.applyProperties(); // 鼠标释放时保存状态
        });
        
        // 圆角大小滑块事件
        document.getElementById('border-radius').addEventListener('input', (e) => {
            document.getElementById('border-radius-value').textContent = e.target.value;
            canvasManager.applyPropertiesWithoutSave(); // 拖动过程中只更新视觉效果，不保存状态
        });
        
        document.getElementById('border-radius').addEventListener('change', (e) => {
            canvasManager.applyProperties(); // 鼠标释放时保存状态
        });

        // 画布鼠标事件（用于自由绘制）
        this.canvas.on('mouse:down', (o) => this.onMouseDown(o));
        this.canvas.on('mouse:move', (o) => this.onMouseMove(o));
        this.canvas.on('mouse:up', () => this.onMouseUp());

        // 图片工具事件
        document.getElementById('image-tool').addEventListener('click', () => {
            document.getElementById('file-input').click();
        });
        
        document.getElementById('file-input').addEventListener('change', (e) => {
            this.handleImageUpload(e.target.files[0]);
        });

        // 文本工具事件
        document.getElementById('text-tool').addEventListener('click', () => {
            this.addText();
        });
    }

    // 设置当前工具
    setCurrentTool(toolName) {
        this.currentTool = toolName;
        
        // 根据工具类型设置画布模式
        switch (toolName) {
            case 'select':
                canvasManager.drawingMode = 'select';
                this.canvas.isDrawingMode = false;
                this.canvas.selection = true;
                this.canvas.defaultCursor = 'default';
                this.canvas.hoverCursor = 'move';
                document.body.style.cursor = 'default';
                this.canvas.forEachObject(obj => {
                    obj.selectable = !obj.locked;
                    obj.evented = !obj.locked;
                });
                break;
            case 'move':
                canvasManager.drawingMode = 'move';
                this.canvas.isDrawingMode = false;
                this.canvas.selection = false;
                this.canvas.defaultCursor = 'grab';
                this.canvas.hoverCursor = 'grab';
                document.body.style.cursor = 'grab';
                break;
            case 'draw':
                canvasManager.drawingMode = 'draw';
                this.canvas.isDrawingMode = true;
                this.canvas.selection = false;
                this.canvas.defaultCursor = 'crosshair';
                this.canvas.hoverCursor = 'crosshair';
                document.body.style.cursor = 'crosshair';
                this.updateDrawingSettings();
                break;
            case 'shape':
                canvasManager.drawingMode = 'shape';
                this.canvas.isDrawingMode = false;
                this.canvas.selection = false;
                this.canvas.defaultCursor = 'crosshair';
                this.canvas.hoverCursor = 'crosshair';
                document.body.style.cursor = 'crosshair';
                // 禁用所有对象的可选择性和事件响应，防止在创建形状时拖动已有对象
                this.canvas.forEachObject(obj => {
                    obj.selectable = false;
                    obj.evented = false;
                });
                break;
            case 'text':
                canvasManager.drawingMode = 'text';
                this.canvas.isDrawingMode = false;
                this.canvas.selection = false;
                this.canvas.defaultCursor = 'text';
                this.canvas.hoverCursor = 'text';
                document.body.style.cursor = 'text';
                break;
            case 'image':
                canvasManager.drawingMode = 'image';
                this.canvas.isDrawingMode = false;
                this.canvas.selection = false;
                this.canvas.defaultCursor = 'crosshair';
                this.canvas.hoverCursor = 'crosshair';
                document.body.style.cursor = 'crosshair';
                break;
            case 'table':
                canvasManager.drawingMode = 'table';
                this.canvas.isDrawingMode = false;
                this.canvas.selection = true;
                this.canvas.defaultCursor = 'default';
                this.canvas.hoverCursor = 'default';
                document.body.style.cursor = 'default';
                break;
            default:
                this.canvas.isDrawingMode = false;
                break;
        }
    }

    // 更新绘制设置
    updateDrawingSettings() {
        const strokeColor = document.getElementById('stroke-color').value;
        const strokeOpacity = parseFloat(document.getElementById('stroke-opacity').value);
        const strokeWidth = parseInt(document.getElementById('stroke-width').value);
        
        // 将颜色转换为RGBA格式以支持透明度
        const strokeColorRGBA = this.hexToRgba(strokeColor, strokeOpacity);
        
        this.drawingSettings.color = strokeColorRGBA;
        this.drawingSettings.width = strokeWidth;
        
        if (this.canvas.freeDrawingBrush) {
            this.canvas.freeDrawingBrush.color = strokeColorRGBA;
            this.canvas.freeDrawingBrush.width = strokeWidth;
        }
    }

    // 鼠标按下事件处理
    onMouseDown(o) {
        // 只处理绘制工具的事件，其他工具的事件在各自的管理器中处理
        if (this.currentTool !== 'draw') return;
        
        // 自由绘制模式由Fabric.js内部处理
    }

    // 鼠标移动事件处理
    onMouseMove(o) {
        if (this.currentTool !== 'draw') return;
        
        // 自由绘制模式由Fabric.js内部处理
    }

    // 鼠标释放事件处理
    onMouseUp() {
        if (this.currentTool !== 'draw') return;
        
        // 自由绘制完成后，将路径添加到图层列表
        const objects = this.canvas.getObjects();
        const lastObject = objects[objects.length - 1];
        
        if (lastObject && !lastObject.id) {
            lastObject.id = `path_${Date.now()}`;
            lastObject.name = '自由绘制';
            lastObject.visible = true;
            lastObject.locked = false;
            
            // 设置原始strokeWidth用于缩放处理
            lastObject.originalStrokeWidth = lastObject.strokeWidth;
            
            if (layerManager) {
                layerManager.addLayer(lastObject);
            }
            
            // 保存状态
            canvasManager.saveState();
        }
    }

    // 处理图片上传
    handleImageUpload(file) {
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            const imgObj = new Image();
            imgObj.src = e.target.result;
            
            imgObj.onload = () => {
                const image = new fabric.Image(imgObj, {
                    left: 50,
                    top: 50,
                    id: `image_${Date.now()}`,
                    name: file.name || '图片',
                    visible: true,
                    locked: false
                });
                
                // 设置原始strokeWidth用于缩放处理
                image.originalStrokeWidth = image.strokeWidth || 0;
                
                // 调整图片大小，确保不会太大
                if (image.width > this.canvas.width * 0.8) {
                    const scale = (this.canvas.width * 0.8) / image.width;
                    image.scale(scale);
                }
                
                this.canvas.add(image);
                this.canvas.setActiveObject(image);
                
                // 添加到图层列表
                if (layerManager) {
                    layerManager.addLayer(image);
                }
                
                // 保存状态
                canvasManager.saveState();
            };
        };
        
        reader.readAsDataURL(file);
        
        // 重置文件输入，以便可以再次选择同一文件
        document.getElementById('file-input').value = '';
    }

    // 添加文本
    addText() {
        const text = new fabric.IText('双击编辑文本', {
            left: 50,
            top: 50,
            fontFamily: 'Arial',
            fontSize: 20,
            fill: document.getElementById('stroke-color').value,
            id: `text_${Date.now()}`,
            name: '文本',
            visible: true,
            locked: false,
            minScaleLimit: 0.1, // 允许缩小到10%
            lockScalingFlip: true, // 防止翻转
            lockUniScaling: false // 允许非等比例缩放（但会被handleObjectScaling强制等比例）
        });
        
        // 设置原始strokeWidth用于缩放处理
        text.originalStrokeWidth = text.strokeWidth || 0;
        
        this.canvas.add(text);
        this.canvas.setActiveObject(text);
        
        // 添加到图层列表
        if (layerManager) {
            layerManager.addLayer(text);
        }
        
        // 保存状态
        canvasManager.saveState();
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
}

// 创建工具管理器实例
const toolManager = new ToolManager();