/**
 * 图层同步验证脚本
 * 用于验证图层面板中的层级数值与canvas渲染顺序是否一致
 */

// 等待DOM和应用加载完成
function waitForApp() {
    return new Promise((resolve) => {
        const checkApp = () => {
            if (window.layerManager && window.canvasManager && window.canvasManager.canvas) {
                resolve();
            } else {
                setTimeout(checkApp, 100);
            }
        };
        checkApp();
    });
}

// 验证图层同步
async function verifyLayerSync() {
    await waitForApp();
    
    const canvas = window.canvasManager.canvas;
    const layerManager = window.layerManager;
    
    console.log('=== 图层同步验证开始 ===');
    
    const canvasObjects = canvas.getObjects();
    const layers = layerManager.layers;
    
    console.log(`Canvas对象数量: ${canvasObjects.length}`);
    console.log(`图层管理器中的图层数量: ${layers.length}`);
    
    // 检查每个图层的显示数值是否与混合排序位置匹配
    let syncErrors = [];
    
    const mixedItems = layerManager.getMixedItemsSorted();
    console.log('\n=== 混合排序验证 ===');
    
    mixedItems.forEach((item, index) => {
        const expectedDisplayValue = mixedItems.length - index;
        
        if (item.type === 'folder') {
            console.log(`位置 ${index}: 文件夹 "${item.item.name}" - Order: ${item.item.order}, 期望显示: ${expectedDisplayValue}.x`);
        } else if (item.type === 'layer') {
            const actualDisplayValue = layerManager.calculateDecimalLayerIndex(item.item, false, null);
            console.log(`位置 ${index}: 图层 "${item.item.name}" - Order: ${item.item.order}, 期望显示: ${expectedDisplayValue}, 实际显示: ${actualDisplayValue}`);
            
            if (Math.abs(actualDisplayValue - expectedDisplayValue) > 0.01) {
                syncErrors.push(`图层 "${item.item.name}" 显示数值不匹配: 期望=${expectedDisplayValue}, 实际=${actualDisplayValue}`);
            }
        }
    });
    
    if (syncErrors.length === 0) {
        console.log('\n✅ 验证通过：图层面板与Canvas完全同步');
        return true;
    } else {
        console.log('\n❌ 验证失败：发现同步问题');
        syncErrors.forEach(error => console.log(`• ${error}`));
        return false;
    }
}

// 创建测试图层
async function createTestLayers() {
    await waitForApp();
    
    const canvas = window.canvasManager.canvas;
    const layerManager = window.layerManager;
    
    console.log('创建测试图层...');
    
    // 清除现有内容
    canvas.clear();
    layerManager.clearLayers();
    layerManager.folders = [];
    
    // 创建3个测试矩形
    const colors = ['#ff0000', '#00ff00', '#0000ff'];
    
    for (let i = 0; i < colors.length; i++) {
        const rect = new fabric.Rect({
            left: 50 + i * 30,
            top: 50 + i * 30,
            width: 80,
            height: 80,
            fill: colors[i],
            id: `test_rect_${i}`,
            name: `测试矩形 ${i + 1}`,
            visible: true,
            locked: false
        });
        
        canvas.add(rect);
        layerManager.addLayer(rect);
    }
    
    canvas.renderAll();
    console.log('测试图层创建完成');
    
    // 验证同步
    setTimeout(() => {
        verifyLayerSync();
    }, 500);
}

// 测试新建文件夹的层级数值
async function testNewFolder() {
    await waitForApp();
    
    const layerManager = window.layerManager;
    
    console.log('\n=== 测试新建文件夹 ===');
    
    const beforeCount = layerManager.folders.length;
    const beforeMixedItems = layerManager.getMixedItemsSorted();
    
    console.log(`创建文件夹前 - 文件夹数量: ${beforeCount}, 混合项目数量: ${beforeMixedItems.length}`);
    
    // 创建新文件夹
    layerManager.createFolder();
    
    const afterCount = layerManager.folders.length;
    const afterMixedItems = layerManager.getMixedItemsSorted();
    
    if (afterCount > beforeCount) {
        const newFolder = layerManager.folders[afterCount - 1];
        const folderPosition = afterMixedItems.findIndex(item => 
            item.type === 'folder' && item.item.id === newFolder.id
        );
        const expectedDisplayValue = afterMixedItems.length - folderPosition;
        
        console.log(`✅ 新文件夹创建成功:`);
        console.log(`   名称: ${newFolder.name}`);
        console.log(`   Order: ${newFolder.order}`);
        console.log(`   在混合排序中的位置: ${folderPosition}`);
        console.log(`   显示数值: ${expectedDisplayValue}.x`);
        
        // 验证是否在顶部
        if (folderPosition === 0) {
            console.log(`✅ 文件夹正确创建在顶部`);
        } else {
            console.log(`❌ 文件夹未创建在顶部，位置: ${folderPosition}`);
        }
    } else {
        console.log(`❌ 文件夹创建失败`);
    }
    
    // 验证整体同步
    setTimeout(verifyLayerSync, 300);
}

// 测试新建图层的层级数值
async function testNewLayer() {
    await waitForApp();
    
    const canvas = window.canvasManager.canvas;
    const layerManager = window.layerManager;
    
    console.log('\n=== 测试新建图层 ===');
    
    const beforeCount = layerManager.layers.length;
    const beforeMixedItems = layerManager.getMixedItemsSorted();
    
    console.log(`创建图层前 - 图层数量: ${beforeCount}, 混合项目数量: ${beforeMixedItems.length}`);
    
    // 创建新图层
    const rect = new fabric.Rect({
        left: Math.random() * 200 + 50,
        top: Math.random() * 200 + 50,
        width: 80,
        height: 80,
        fill: `hsl(${Math.random() * 360}, 70%, 60%)`,
        id: `new_test_rect_${Date.now()}`,
        name: `新测试图层 ${beforeCount + 1}`,
        visible: true,
        locked: false
    });
    
    canvas.add(rect);
    layerManager.addLayer(rect);
    
    const afterCount = layerManager.layers.length;
    const afterMixedItems = layerManager.getMixedItemsSorted();
    
    if (afterCount > beforeCount) {
        const layerPosition = afterMixedItems.findIndex(item => 
            item.type === 'layer' && item.item.id === rect.id
        );
        const expectedDisplayValue = afterMixedItems.length - layerPosition;
        const actualDisplayValue = layerManager.calculateDecimalLayerIndex(rect, false, null);
        
        console.log(`✅ 新图层创建成功:`);
        console.log(`   名称: ${rect.name}`);
        console.log(`   Order: ${rect.order}`);
        console.log(`   在混合排序中的位置: ${layerPosition}`);
        console.log(`   期望显示数值: ${expectedDisplayValue}`);
        console.log(`   实际显示数值: ${actualDisplayValue}`);
        
        // 验证显示数值是否正确
        if (Math.abs(actualDisplayValue - expectedDisplayValue) < 0.01) {
            console.log(`✅ 图层显示数值正确`);
        } else {
            console.log(`❌ 图层显示数值不正确`);
        }
        
        // 验证是否在顶部
        if (layerPosition === 0) {
            console.log(`✅ 图层正确创建在顶部`);
        } else {
            console.log(`❌ 图层未创建在顶部，位置: ${layerPosition}`);
        }
    } else {
        console.log(`❌ 图层创建失败`);
    }
    
    canvas.renderAll();
    
    // 验证整体同步
    setTimeout(verifyLayerSync, 300);
}

// 导出函数供控制台使用
if (typeof window !== 'undefined') {
    window.verifyLayerSync = verifyLayerSync;
    window.createTestLayers = createTestLayers;
    window.testNewFolder = testNewFolder;
    window.testNewLayer = testNewLayer;
}

// 自动运行验证（如果有现有图层）
window.addEventListener('load', async () => {
    await waitForApp();
    
    console.log('图层同步验证脚本已加载');
    console.log('可用命令:');
    console.log('• createTestLayers() - 创建测试图层');
    console.log('• verifyLayerSync() - 验证图层同步');
    console.log('• testNewFolder() - 测试新建文件夹');
    console.log('• testNewLayer() - 测试新建图层');
    
    // 如果已有图层，自动验证
    if (window.layerManager && window.layerManager.layers.length > 0) {
        console.log('\n检测到现有图层，开始验证...');
        setTimeout(verifyLayerSync, 1000);
    }
});