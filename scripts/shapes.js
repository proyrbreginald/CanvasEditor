/**
 * shapes.js - 形状绘制模块
 * 负责处理各种形状的创建和编辑
 */

class ShapeManager {
    constructor() {
        this.canvas = null;
        this.currentShape = null;
        this.isDrawing = false;
        this.startPoint = { x: 0, y: 0 };
        this.currentShapeType = null;
    }

    // 初始化形状管理器
    initialize(canvas) {
        this.canvas = canvas;
        this.setupEventListeners();
        return this;
    }

    // 设置事件监听
    setupEventListeners() {
        // 形状按钮点击事件
        const shapeButtons = document.querySelectorAll('.shape-btn');
        shapeButtons.forEach(button => {
            button.addEventListener('click', () => {
                const shapeType = button.dataset.shape;
                this.setCurrentShapeType(shapeType);
                
                // 激活形状按钮
                shapeButtons.forEach(btn => btn.classList.remove('active'));
                button.classList.add('active');
                
                // 激活形状工具
                const shapeToolBtn = document.getElementById('shape-tool');
                if (shapeToolBtn) {
                    shapeToolBtn.click();
                }
            });
        });

        // 画布鼠标事件
        this.canvas.on('mouse:down', (o) => this.onMouseDown(o));
        this.canvas.on('mouse:move', (o) => this.onMouseMove(o));
        this.canvas.on('mouse:up', (o) => this.onMouseUp(o));
    }

    // 设置当前形状类型
    setCurrentShapeType(shapeType) {
        this.currentShapeType = shapeType;
    }

    // 鼠标按下事件处理
    onMouseDown(o) {
        // 如果不是形状工具或没有选择形状类型，则不处理
        const shapeToolBtn = document.getElementById('shape-tool');
        if (!shapeToolBtn || !shapeToolBtn.classList.contains('active') || !this.currentShapeType) {
            return;
        }
        
        // 阻止事件传播，避免触发其他对象的拖动
        o.e.preventDefault();
        o.e.stopPropagation();
        
        // 禁用画布的对象选择，避免在绘制时选中其他对象
        this.canvas.selection = false;
        this.canvas.discardActiveObject();
        
        // 开始绘制
        this.isDrawing = true;
        
        // 获取鼠标位置（相对于画布）
        const pointer = this.canvas.getPointer(o.e);
        this.startPoint.x = pointer.x;
        this.startPoint.y = pointer.y;
        
        // 创建初始形状
        this.createShape(pointer);
    }

    // 鼠标移动事件处理
    onMouseMove(o) {
        if (!this.isDrawing) return;
        
        const pointer = this.canvas.getPointer(o.e);
        
        // 根据鼠标位置调整形状大小
        this.updateShapeSize(pointer);
    }

    // 鼠标释放事件处理
    onMouseUp() {
        if (!this.isDrawing) return;
        
        this.isDrawing = false;
        
        // 完成形状绘制
        if (this.currentShape) {
            // 设置形状属性
            this.currentShape.set({
                id: `shape_${Date.now()}`,
                name: `${this.getShapeName(this.currentShapeType)}`,
                visible: true,
                locked: false,
                selectable: false,  // 新创建的形状也要设置为不可选择，保持形状工具状态
                evented: false      // 新创建的形状也要设置为不响应事件，保持形状工具状态
            });
            
            // 添加到图层列表
            if (layerManager) {
                layerManager.addLayer(this.currentShape);
            }
            
            // 保存状态
            canvasManager.saveState();
            
            this.currentShape = null;
        }
        
        // 不恢复canvas.selection，保持形状工具的状态
        // 让工具管理器来控制画布的选择模式
    }

    // 创建形状
    createShape(pointer) {
        // 获取当前颜色、透明度、线条宽度和圆角大小
        const strokeColor = document.getElementById('stroke-color').value;
        const fillColor = document.getElementById('fill-color').value;
        const strokeOpacity = parseFloat(document.getElementById('stroke-opacity').value);
        const fillOpacity = parseFloat(document.getElementById('fill-opacity').value);
        const strokeWidth = parseInt(document.getElementById('stroke-width').value);
        const borderRadius = parseInt(document.getElementById('border-radius').value);
        
        // 将颜色转换为RGBA格式以支持透明度
        const strokeColorRGBA = this.hexToRgba(strokeColor, strokeOpacity);
        const fillColorRGBA = this.hexToRgba(fillColor, fillOpacity);
        
        let shape;
        
        switch (this.currentShapeType) {
            case 'rect':
                shape = new fabric.Rect({
                    left: pointer.x,
                    top: pointer.y,
                    width: 0,
                    height: 0,
                    fill: fillColorRGBA,
                    stroke: strokeColorRGBA,
                    strokeWidth: strokeWidth,
                    rx: borderRadius,
                    ry: borderRadius
                });
                break;
                
            case 'circle':
                shape = new fabric.Circle({
                    left: pointer.x,
                    top: pointer.y,
                    radius: 0,
                    fill: fillColorRGBA,
                    stroke: strokeColorRGBA,
                    strokeWidth: strokeWidth
                });
                break;
                
            case 'triangle':
                shape = new fabric.Triangle({
                    left: pointer.x,
                    top: pointer.y,
                    width: 0,
                    height: 0,
                    fill: fillColorRGBA,
                    stroke: strokeColorRGBA,
                    strokeWidth: strokeWidth
                });
                break;
                
            case 'line':
                shape = new fabric.Line(
                    [pointer.x, pointer.y, pointer.x, pointer.y],
                    {
                        stroke: strokeColorRGBA,
                        strokeWidth: strokeWidth,
                        strokeUniform: true
                    }
                );
                break;
                
            case 'ellipse':
                shape = new fabric.Ellipse({
                    left: pointer.x,
                    top: pointer.y,
                    rx: 0,
                    ry: 0,
                    fill: fillColorRGBA,
                    stroke: strokeColorRGBA,
                    strokeWidth: strokeWidth
                });
                break;
                
            case 'star':
                // 创建五角星
                shape = this.createStar(pointer.x, pointer.y, 0, 0, 5, {
                    fill: fillColorRGBA,
                    stroke: strokeColorRGBA,
                    strokeWidth: strokeWidth
                });
                break;
        }
        
        if (shape) {
            // 设置原始strokeWidth用于缩放处理
            shape.originalStrokeWidth = strokeWidth;
            
            // 生成唯一ID
            shape.id = 'shape_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            
            this.canvas.add(shape);
            this.currentShape = shape;
        }
    }

    // 更新形状大小
    updateShapeSize(pointer) {
        if (!this.currentShape) return;
        
        const dx = pointer.x - this.startPoint.x;
        const dy = pointer.y - this.startPoint.y;
        
        switch (this.currentShapeType) {
            case 'rect':
                if (dx > 0) {
                    this.currentShape.set({ width: dx });
                } else {
                    this.currentShape.set({ left: pointer.x, width: Math.abs(dx) });
                }
                
                if (dy > 0) {
                    this.currentShape.set({ height: dy });
                } else {
                    this.currentShape.set({ top: pointer.y, height: Math.abs(dy) });
                }
                break;
                
            case 'circle':
                const radius = Math.sqrt(dx * dx + dy * dy);
                this.currentShape.set({ radius: radius / 2 });
                break;
                
            case 'triangle':
                if (dx > 0) {
                    this.currentShape.set({ width: dx });
                } else {
                    this.currentShape.set({ left: pointer.x, width: Math.abs(dx) });
                }
                
                if (dy > 0) {
                    this.currentShape.set({ height: dy });
                } else {
                    this.currentShape.set({ top: pointer.y, height: Math.abs(dy) });
                }
                break;
                
            case 'line':
                this.currentShape.set({ x2: pointer.x, y2: pointer.y });
                break;
                
            case 'ellipse':
                const rx = Math.abs(dx) / 2;
                const ry = Math.abs(dy) / 2;
                
                if (dx > 0) {
                    this.currentShape.set({ rx: rx });
                } else {
                    this.currentShape.set({ left: pointer.x, rx: rx });
                }
                
                if (dy > 0) {
                    this.currentShape.set({ ry: ry });
                } else {
                    this.currentShape.set({ top: pointer.y, ry: ry });
                }
                break;
                
            case 'star':
                // 更新五角星大小
                const outerRadius = Math.max(Math.abs(dx), Math.abs(dy));
                const innerRadius = outerRadius / 2;
                
                // 重新创建五角星
                this.canvas.remove(this.currentShape);
                this.currentShape = this.createStar(
                    this.startPoint.x, 
                    this.startPoint.y, 
                    outerRadius, 
                    innerRadius, 
                    5, 
                    {
                        fill: this.currentShape.fill,
                        stroke: this.currentShape.stroke,
                        strokeWidth: this.currentShape.strokeWidth
                    }
                );
                this.canvas.add(this.currentShape);
                break;
        }
        
        this.canvas.renderAll();
    }

    // 创建五角星
    createStar(centerX, centerY, outerRadius, innerRadius, points, options) {
        // 如果内半径未指定，设为外半径的一半
        innerRadius = innerRadius || outerRadius / 2;
        
        // 如果点数未指定，默认为5（五角星）
        points = points || 5;
        
        // 计算角度增量
        const angleIncrement = Math.PI / points;
        
        // 创建路径点
        const pathData = [];
        
        for (let i = 0; i < points * 2; i++) {
            const radius = i % 2 === 0 ? outerRadius : innerRadius;
            const angle = i * angleIncrement - Math.PI / 2; // 从顶部开始
            
            const x = centerX + radius * Math.cos(angle);
            const y = centerY + radius * Math.sin(angle);
            
            if (i === 0) {
                pathData.push('M', x, y);
            } else {
                pathData.push('L', x, y);
            }
        }
        
        pathData.push('Z');
        
        // 创建路径对象
        const star = new fabric.Path(pathData.join(' '), options);
        star.starType = 'star'; // 标记为五角星类型
        return star;
    }

    // 获取形状名称
    getShapeName(shapeType) {
        const shapeNames = {
            'rect': '矩形',
            'circle': '圆形',
            'triangle': '三角形',
            'line': '直线',
            'ellipse': '椭圆',
            'star': '五角星'
        };
        return shapeNames[shapeType] || '形状';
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

// 创建形状管理器实例
const shapeManager = new ShapeManager();