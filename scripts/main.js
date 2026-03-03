/**
 * main.js - 主脚本文件
 * 负责初始化和协调各个模块的工作
 */

// 等待DOM加载完成
document.addEventListener('DOMContentLoaded', () => {
    // 初始化画布
    const canvas = canvasManager.initialize();
    
    // 初始化图层管理器
    layerManager.initialize(canvas);
    
    // 保存初始状态（在layerManager初始化后）
    canvasManager.saveState();
    
    // 初始化形状管理器
    shapeManager.initialize(canvas);
    
    // 初始化工具管理器
    toolManager.initialize(canvas);
    
    // 初始化文件操作管理器
    fileOperationsManager.initialize(canvas);
    

    
    // 默认选择选择工具
    document.getElementById('select-tool').click();
    

    
    // 绑定撤销重做按钮事件
    document.getElementById('undo').addEventListener('click', () => {
        canvasManager.undo();
    });
    
    document.getElementById('redo').addEventListener('click', () => {
        canvasManager.redo();
    });
    
    // 添加键盘快捷键说明
    setupKeyboardShortcuts();
});

// 设置键盘快捷键
function setupKeyboardShortcuts() {
    // 创建快捷键提示
    const shortcuts = [
        { key: 'Ctrl + Z', description: '撤销' },
        { key: 'Ctrl + Y', description: '重做' },
        { key: 'Delete', description: '删除选中对象' },
        { key: 'Ctrl + S', description: '保存画布' },
        { key: 'Ctrl + O', description: '打开文件' },
        { key: 'Ctrl + E', description: '导出图片' },
        { key: 'Ctrl + P', description: '打印画布' },
        { key: 'Ctrl + C', description: '复制图层/文件夹' },
        { key: 'Ctrl + V', description: '粘贴图层/文件夹' }
    ];
    
    // 复制的图层数据（保留兼容性）
    let copiedLayer = null;
    
    // 添加全局键盘事件监听
    document.addEventListener('keydown', (e) => {
        // Ctrl+S: 保存
        if (e.ctrlKey && e.key === 's') {
            e.preventDefault();
            document.getElementById('save-file').click();
        }
        // Ctrl+O: 打开
        else if (e.ctrlKey && e.key === 'o') {
            e.preventDefault();
            document.getElementById('open-file').click();
        }
        // Ctrl+E: 导出
        else if (e.ctrlKey && e.key === 'e') {
            e.preventDefault();
            document.getElementById('export-image').click();
        }
        // Ctrl+P: 打印
        else if (e.ctrlKey && e.key === 'p') {
            e.preventDefault();
            document.getElementById('print-canvas').click();
        }
        // Ctrl+C: 复制图层或文件夹
        else if (e.ctrlKey && e.key === 'c') {
            e.preventDefault();
            copyLayerOrFolder();
        }
        // Ctrl+V: 粘贴图层或文件夹
        else if (e.ctrlKey && e.key === 'v') {
            e.preventDefault();
            pasteLayerOrFolder();
        }
    });
    
    // 智能复制函数（支持图层和文件夹）
    function copyLayerOrFolder() {
        // 检查是否有选中的文件夹
        const selectedFolder = layerManager.layersListElement.querySelector('.folder-item.active');
        if (selectedFolder) {
            const folderId = selectedFolder.dataset.folderId;
            layerManager.copyFolder(folderId);
            return;
        }
        
        // 检查是否有选中的图层
        const activeObject = canvasManager.canvas.getActiveObject();
        if (activeObject) {
            layerManager.copyLayer(activeObject.id);
            return;
        }
        
        console.log('没有选中的图层或文件夹');
    }
    
    // 智能粘贴函数（支持图层和文件夹）
    function pasteLayerOrFolder() {
        // 使用新的图层管理器粘贴功能
        if (layerManager.paste()) {
            return;
        }
        
        // 兼容旧版本的复制数据
        if (copiedLayer) {
            copiedLayer.clone((cloned) => {
                cloned.set({
                    left: cloned.left + 20,
                    top: cloned.top + 20,
                    id: `layer_${layerManager.nextLayerId++}`,
                    name: `${cloned.name || '图层'} 副本`
                });
                
                canvasManager.canvas.add(cloned);
                canvasManager.canvas.setActiveObject(cloned);
                canvasManager.canvas.renderAll();
                
                layerManager.addLayer(cloned);
                canvasManager.saveState();
                
                console.log('图层已粘贴');
            });
        } else {
            console.log('没有复制的内容');
        }
    }
    
    // 保留原有的复制图层函数（向后兼容）
    function copyLayer() {
        const activeObject = canvasManager.canvas.getActiveObject();
        if (!activeObject) {
            console.log('没有选中的图层');
            return;
        }
        
        activeObject.clone((cloned) => {
            copiedLayer = cloned;
            console.log('图层已复制');
        });
    }
    
    // 保留原有的粘贴图层函数（向后兼容）
    function pasteLayer() {
        if (!copiedLayer) {
            console.log('没有复制的图层');
            return;
        }
        
        copiedLayer.clone((cloned) => {
            cloned.set({
                left: cloned.left + 20,
                top: cloned.top + 20,
                id: `layer_${layerManager.nextLayerId++}`,
                name: `${cloned.name || '图层'} 副本`
            });
            
            canvasManager.canvas.add(cloned);
            canvasManager.canvas.setActiveObject(cloned);
            canvasManager.canvas.renderAll();
            
            layerManager.addLayer(cloned);
            canvasManager.saveState();
            
            console.log('图层已粘贴');
        });
    }
}