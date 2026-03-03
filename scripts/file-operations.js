/**
 * file-operations.js - 文件操作模块
 * 负责处理保存、加载、导出和打印等功能
 */

class FileOperationsManager {
    constructor() {
        this.canvas = null;
        this.exportModal = document.getElementById('export-modal');
    }

    // 初始化文件操作管理器
    initialize(canvas) {
        this.canvas = canvas;
        this.setupEventListeners();
        return this;
    }

    // 设置事件监听
    setupEventListeners() {
        // 新建画布
        document.getElementById('new-canvas').addEventListener('click', () => {
            this.createNewCanvas();
        });

        // 保存文件
        document.getElementById('save-file').addEventListener('click', () => {
            this.saveToFile();
        });

        // 打开文件
        document.getElementById('open-file').addEventListener('click', () => {
            document.getElementById('open-project-input').click();
        });
        
        document.getElementById('open-project-input').addEventListener('change', (e) => {
            this.openFromFile(e.target.files[0]);
        });

        // 导出图片
        document.getElementById('export-image').addEventListener('click', () => {
            this.showExportModal();
        });
        
        // 关闭导出模态框
        document.querySelector('.close-modal').addEventListener('click', () => {
            this.closeExportModal();
        });
        
        // 导出质量滑块
        document.getElementById('export-quality').addEventListener('input', (e) => {
            const quality = parseFloat(e.target.value);
            document.getElementById('quality-value').textContent = `${Math.round(quality * 100)}%`;
            this.updateExportPreview();
        });
        
        // 导出格式选择
        document.getElementById('export-format').addEventListener('change', () => {
            this.updateExportPreview();
        });
        
        // 下载按钮
        document.getElementById('download-btn').addEventListener('click', () => {
            this.downloadImage();
        });

        // 打印画布
        document.getElementById('print-canvas').addEventListener('click', () => {
            this.printCanvas();
        });

        // 点击模态框背景关闭
        window.addEventListener('click', (e) => {
            if (e.target === this.exportModal) {
                this.closeExportModal();
            }
        });
    }

    // 创建新画布
    createNewCanvas() {
        canvasManager.clearCanvas();
    }

    // 保存到文件
    saveToFile() {
        // 获取画布数据
        const canvasData = this.canvas.toJSON(['id', 'name', 'locked', 'visible']);
        const dataStr = JSON.stringify(canvasData);
        
        // 创建下载链接
        const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
        const exportName = 'canvas_' + new Date().toISOString().slice(0, 10) + '.json';
        
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportName);
        linkElement.click();
    }

    // 从文件打开
    openFromFile(file) {
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const jsonData = JSON.parse(e.target.result);
                
                // 加载画布数据
                this.canvas.loadFromJSON(jsonData, () => {
                    this.canvas.renderAll();
                    
                    // 更新图层列表
                    if (layerManager) {
                        layerManager.refreshLayersList();
                    }
                    
                    // 保存状态
                    canvasManager.saveState();
                });
            } catch (error) {
                alert('无法加载文件：' + error.message);
            }
        };
        
        reader.readAsText(file);
        
        // 重置文件输入，以便可以再次选择同一文件
        document.getElementById('open-project-input').value = '';
    }

    // 显示导出模态框
    showExportModal() {
        this.exportModal.style.display = 'block';
        this.updateExportPreview();
    }

    // 关闭导出模态框
    closeExportModal() {
        this.exportModal.style.display = 'none';
    }

    // 更新导出预览
    updateExportPreview() {
        const format = document.getElementById('export-format').value;
        const quality = parseFloat(document.getElementById('export-quality').value);
        
        // 获取画布数据URL
        const dataURL = canvasManager.toDataURL(format, quality);
        
        // 更新预览
        const previewContainer = document.getElementById('export-preview-container');
        previewContainer.innerHTML = '';
        
        const img = document.createElement('img');
        img.src = dataURL;
        img.style.maxWidth = '100%';
        img.style.maxHeight = '200px';
        
        previewContainer.appendChild(img);
    }

    // 下载图片
    downloadImage() {
        const format = document.getElementById('export-format').value;
        const quality = parseFloat(document.getElementById('export-quality').value);
        
        // 获取画布数据URL
        const dataURL = canvasManager.toDataURL(format, quality);
        
        // 创建下载链接
        const exportName = 'canvas_' + new Date().toISOString().slice(0, 10) + '.' + format;
        
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataURL);
        linkElement.setAttribute('download', exportName);
        linkElement.click();
        
        // 关闭模态框
        this.closeExportModal();
    }

    // 打印画布
    printCanvas() {
        // 创建打印窗口
        const printWindow = window.open('');
        
        // 获取画布数据URL
        const dataURL = canvasManager.toDataURL('png', 1.0);
        
        // 创建打印内容
        printWindow.document.write(`
            <html>
                <head>
                    <title>打印画布</title>
                    <style>
                        body {
                            margin: 0;
                            padding: 0;
                            display: flex;
                            justify-content: center;
                            align-items: center;
                            height: 100vh;
                        }
                        img {
                            max-width: 100%;
                            max-height: 100%;
                        }
                    </style>
                </head>
                <body>
                    <img src="${dataURL}" />
                    <script>
                        // 页面加载完成后自动打印
                        window.onload = function() {
                            setTimeout(function() {
                                window.print();
                                window.close();
                            }, 200);
                        };
                    </script>
                </body>
            </html>
        `);
        
        printWindow.document.close();
    }
}

// 创建文件操作管理器实例
const fileOperationsManager = new FileOperationsManager();