class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene' });
    }

    preload() {
        // 数独不需要加载图片，这里留空
    }

    create() {
        // --- 配置参数 ---
        const cellSize = 60; // 每个格子的大小 (像素)
        const gridSize = 9;  // 9x9 网格
        const boardSize = cellSize * gridSize; // 棋盘总宽高
        
        // --- 1. 创建棋盘容器 ---
        // 将棋盘放置在屏幕上方，为统计面板留出空间
        const startX = (this.scale.width - boardSize) / 2;
        // 棋盘稍微上移，为下方的统计面板留出约100px的空间
        const startY = (this.scale.height - boardSize - 100) / 2;
        this.boardContainer = this.add.container(startX, startY);

        // --- 2. 绘制背景和网格线 ---
        const graphics = this.add.graphics();
        this.boardContainer.add(graphics);
        graphics.setDepth(0); // 背景在最底层

        // 2.1 绘制白色背景
        graphics.fillStyle(0xffffff, 1);
        graphics.fillRect(0, 0, boardSize, boardSize);

        // 2.2 绘制线条
        // 我们可以一次性画完所有线，区分粗细
        for (let i = 0; i <= gridSize; i++) {
            // 判断是否是 3x3 的分割线 (第0, 3, 6, 9 条线)
            const isThick = (i % 3 === 0);
            const lineWidth = isThick ? 4 : 1;
            const color = 0x000000;

            graphics.lineStyle(lineWidth, color, 1);

            // 绘制垂直线 (Vertical Lines)
            // moveTo(x, y) -> lineTo(x, y)
            graphics.moveTo(i * cellSize, 0);
            graphics.lineTo(i * cellSize, boardSize);

            // 绘制水平线 (Horizontal Lines)
            graphics.moveTo(0, i * cellSize);
            graphics.lineTo(boardSize, i * cellSize);
        }
        
        graphics.strokePath(); // 执行绘制命令

        // --- 3. 创建单元格交互区域和文字 ---
        // 我们用一个二维数组来存储单元格的引用，方便后续修改数字
        this.gridCells = []; 

        for (let row = 0; row < gridSize; row++) {
            this.gridCells[row] = [];
            for (let col = 0; col < gridSize; col++) {
                
                const x = col * cellSize;
                const y = row * cellSize;

                // 3.1 创建交互背景 (透明矩形)
                // setOrigin(0,0) 让坐标基于左上角
                const cellZone = this.add.rectangle(x, y, cellSize, cellSize, 0x00ff00, 0)
                    .setOrigin(0, 0)
                    .setInteractive();

                // 绑定数据：让这个对象知道自己在第几行第几列
                cellZone.setData('row', row);
                cellZone.setData('col', col);

                // 3.2 创建数字文本 (居中显示)
                // x + cellSize/2 是为了让文字在格子中心
                const cellText = this.add.text(x + cellSize / 2, y + cellSize / 2, '', {
                    fontFamily: 'Arial',
                    fontSize: '32px',
                    color: '#000000',
                    align: 'center'
                }).setOrigin(0.5);

                // 将它们加入容器，并设置深度确保在选中高亮之上
                this.boardContainer.add(cellZone);
                this.boardContainer.add(cellText);
                cellZone.setDepth(2); // 确保在选中高亮之上
                cellText.setDepth(3); // 文字在最上层

                // 存入数组，格式: { zone, text, value }
                this.gridCells[row][col] = {
                    bg: cellZone,
                    text: cellText,
                    value: 0
                };

                // --- 4. 添加点击事件 ---
                cellZone.on('pointerdown', () => {
                    this.selectCell(row, col);
                });
            }
        }

        // 初始化一个用于标记选中的光标 (高亮背景)
        // 使用 graphics 对象绘制选中高亮，添加到容器中
        // 注意：必须在背景 graphics 之后添加，这样才会显示在背景之上
        this.selectionGraphics = this.add.graphics();
        this.boardContainer.add(this.selectionGraphics);
        // 设置深度：确保在背景(0)之上，在交互区域和文字之前
        this.selectionGraphics.setDepth(1);
        
        // 记录当前选中的格子
        this.selectedCell = null;

        const puzzleData = [
            [5, 3, 0, 0, 7, 0, 0, 0, 0],
            [6, 0, 0, 1, 9, 5, 0, 0, 0],
            [0, 9, 8, 0, 0, 0, 0, 6, 0],
            [8, 0, 0, 0, 6, 0, 0, 0, 3],
            [4, 0, 0, 8, 0, 3, 0, 0, 1],
            [7, 0, 0, 0, 2, 0, 0, 0, 6],
            [0, 6, 0, 0, 0, 0, 2, 8, 0],
            [0, 0, 0, 4, 1, 9, 0, 0, 5],
            [0, 0, 0, 0, 8, 0, 0, 7, 9]
        ];

        this.loadPuzzle(puzzleData);

        // --- 5. 创建统计数据区域 ---
        this.createStatisticsPanel();

        // --- 6. 添加键盘输入事件 ---
        this.setupKeyboardInput();
    }

    /**
     * 将二维数组数据填入棋盘
     * @param {number[][]} puzzle - 9x9 的数字数组
     */
    loadPuzzle(puzzle) {
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col++) {
                const value = puzzle[row][col];
                const cell = this.gridCells[row][col];

                // 更新逻辑值
                cell.value = value;

                if (value !== 0) {
                    // --- Case A: 这是一个题目数字 ---
                    cell.text.setText(value);
                    cell.text.setColor('#000'); // 黑色，表示固定
                    cell.text.setFontStyle('normal'); // 加粗
                    
                    // 标记为固定，禁止后续逻辑修改它
                    cell.isFixed = true; 
                } else {
                    // --- Case B: 这是一个空格 ---
                    cell.text.setText(''); // 显示为空字符串
                    cell.text.setColor('#00f'); // 蓝色，表示这是用户填的(未来)
                    cell.text.setFontStyle('bold');
                    
                    cell.isFixed = false;
                }
            }
        }
        
        // 如果统计面板已创建，更新统计数据
        if (this.statTexts) {
            this.updateStatistics();
        }
    }

    // --- 选中格子的逻辑 ---
    selectCell(row, col) {
        console.log(`选中了: 行 ${row}, 列 ${col}`);
                
        // 1. 清除之前所有单元格的高亮背景
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                // 恢复单元格背景为透明
                const cell = this.gridCells[r][c];
                cell.bg.setFillStyle(0x00ff00, 0); // 透明背景
            }
        }
        
        // 2. 清除 graphics 绘制的边框
        this.selectionGraphics.clear();
        
        // 3. 高亮当前选中的单元格
        this.highlightSelected(row, col);

        // 4. 更新状态
        this.selectedCell = { row, col };
    }

    highlightSelected(row, col) {
        this.highlightCell(row, col);

        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                if (r == row && c == col) {
                    continue;
                }

                const cell = this.gridCells[r][c];
                if (cell.value !== 0 && cell.value === this.gridCells[row][col].value) {
                    this.highlightCell(r, c);
                } else if (r == row || c == col || (Math.floor(r / 3) == Math.floor(row / 3) && Math.floor(c / 3) == Math.floor(col / 3))) {
                    this.gridCells[r][c].bg.setFillStyle(0xffb6c1, 0.2); // 浅粉色背景
                }
            }
        }
    }

    highlightCell(row, col) {
        const cellSize = 60;
        const cell = this.gridCells[row][col];
        cell.bg.setFillStyle(0x87ceeb, 0.4); // 天蓝色背景

        // 4. 使用 graphics 绘制边框以增强选中效果
        this.selectionGraphics.lineStyle(3, 0x4169e1, 1); // 蓝色边框，完全不透明
        this.selectionGraphics.strokeRect(col * cellSize, row * cellSize, cellSize, cellSize);
    }

    clearAllCellHighlight() {
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                const cell = this.gridCells[r][c];
                cell.bg.setFillStyle(0x00ff00, 0); // 透明背景
            }
        }

        this.selectionGraphics.clear();
    }

    /**
     * 创建统计数据面板（显示每个数字的剩余可填充个数）
     */
    createStatisticsPanel() {
        const cellSize = 60;
        const gridSize = 9;
        const boardSize = cellSize * gridSize;
        // 使用与棋盘相同的位置计算方式
        const startX = (this.scale.width - boardSize) / 2;
        const startY = (this.scale.height - boardSize - 100) / 2; // 与棋盘位置计算保持一致
        const panelY = startY + boardSize + 25; // 棋盘下方25像素处
        
        // 存储统计文本对象的数组
        this.statTexts = [];
        // 存储每个统计框的 graphics 对象
        this.statBoxGraphics = [];
        // 存储每个统计框的位置和大小信息
        this.statBoxInfo = [];
        
        // 创建1-9的统计显示
        const statItemWidth = boardSize / 9; // 每个数字占用的宽度
        const statY = panelY + 30; // 标题下方30像素
        
        for (let num = 1; num <= 9; num++) {
            const statX = startX + (num - 1) * statItemWidth + statItemWidth / 2;
            
            // 创建白色背景框
            const boxWidth = statItemWidth - 10; // 框的宽度，留出一些边距
            const boxHeight = 75; // 框的高度，足够容纳数字和剩余数量
            const boxX = statX - boxWidth / 2; // 框的左上角x坐标
            const boxY = statY - 20; // 框的左上角y坐标，稍微上移以包含数字标签
            
            // 为每个统计框创建独立的 graphics 对象
            const boxGraphics = this.add.graphics();
            boxGraphics.setDepth(0); // 背景框在最底层
            
            // 绘制白色背景（圆角矩形）
            const borderRadius = 8; // 圆角半径
            boxGraphics.fillStyle(0xffffff, 1); // 白色填充
            boxGraphics.fillRoundedRect(boxX, boxY, boxWidth, boxHeight, borderRadius);
            
            // 绘制圆角边框线
            boxGraphics.lineStyle(1, 0xcccccc, 1); // 浅灰色边框
            boxGraphics.strokeRoundedRect(boxX, boxY, boxWidth, boxHeight, borderRadius);
            
            // 存储 graphics 对象引用和框的信息
            this.statBoxGraphics[num] = boxGraphics;
            this.statBoxInfo[num] = {
                x: boxX,
                y: boxY,
                width: boxWidth,
                height: boxHeight,
                borderRadius: borderRadius
            };
            
            // 数字标签（显示在顶部）
            const numLabel = this.add.text(statX, statY + 6, num.toString(), {
                fontFamily: 'Arial',
                fontSize: '34px',
                color: '#0066ff',
                align: 'center',
                fontStyle: 'normal'
            }).setOrigin(0.5);
            numLabel.setDepth(1); // 确保文字在背景框之上
            
            // 为 numLabel 添加交互事件
            numLabel.setInteractive({ useHandCursor: true }); // 鼠标悬停时显示手型光标
            
            // 鼠标悬停时高亮对应的统计框
            numLabel.on('pointerover', () => {
                this.highlightStatBox(num);
            });
            
            // 鼠标离开时取消高亮
            numLabel.on('pointerout', () => {
                this.clearStatBoxHighlight();
            });
            
            // 点击时也高亮
            numLabel.on('pointerdown', () => {
                this.highlightStatBox(num);
            });
            
            // 剩余数量文本（显示在背景框底部附近）
            // 背景框底部 = boxY + boxHeight = (statY - 20) + 75 = statY + 55
            // 留出一些内边距，放在 statY + 48 左右
            const countText = this.add.text(statX, statY + 36, '9', {
                fontFamily: 'Arial',
                fontSize: '16px',
                color: '#000000',
                align: 'center',
                fontStyle: 'normal'
            }).setOrigin(0.5);
            countText.setDepth(1); // 确保文字在背景框之上
            
            this.statTexts[num] = countText;
        }
        
        // 初始化统计数据
        this.updateStatistics();
    }

    /**
     * 更新统计数据（计算每个数字的剩余可填充个数）
     */
    updateStatistics() {
        // 统计每个数字已填充的个数
        const counts = {};
        for (let num = 1; num <= 9; num++) {
            counts[num] = 0;
        }
        
        // 遍历所有单元格，统计已填充的数字
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col++) {
                const value = this.gridCells[row][col].value;
                if (value >= 1 && value <= 9) {
                    counts[value]++;
                }
            }
        }
        
        // 更新显示：剩余个数 = 9 - 已填充个数
        for (let num = 1; num <= 9; num++) {
            const remaining = 9 - counts[num];
            if (this.statTexts[num]) {
                this.statTexts[num].setText(remaining.toString());
                
                // 如果剩余为0，改变颜色提示
                if (remaining === 0) {
                    this.statTexts[num].setColor('#ff0000'); // 红色表示已填满
                } else {
                    this.statTexts[num].setColor('#000000'); // 黑色表示还有剩余
                }
            }
        }
    }

    /**
     * 高亮指定数字的统计框
     * @param {number} num - 要高亮的数字 (1-9)
     */
    highlightStatBox(num) {
        // 先清除所有高亮
        this.clearStatBoxHighlight();
        
        // 高亮指定的统计框
        if (this.statBoxGraphics[num] && this.statBoxInfo[num]) {
            const info = this.statBoxInfo[num];
            const boxGraphics = this.statBoxGraphics[num];
            
            // 清除原有绘制
            boxGraphics.clear();
            
            // 绘制高亮背景（浅蓝色）
            boxGraphics.fillStyle(0x87ceeb, 0.6); // 浅蓝色，透明度0.6
            boxGraphics.fillRoundedRect(info.x, info.y, info.width, info.height, info.borderRadius);
            
            // 绘制高亮边框（更明显的蓝色边框）
            boxGraphics.lineStyle(2, 0x4169e1, 1); // 蓝色边框，更粗
            boxGraphics.strokeRoundedRect(info.x, info.y, info.width, info.height, info.borderRadius);

            for (let r = 0; r < 9; r++) {
                for (let c = 0; c < 9; c++) {
                    const cell = this.gridCells[r][c];
                    if (cell.value === num) {
                        this.highlightCell(r, c);
                    }
                }
            }
        }
    }

    /**
     * 清除所有统计框的高亮，恢复为默认样式
     */
    clearStatBoxHighlight() {
        this.clearAllCellHighlight();
        for (let num = 1; num <= 9; num++) {
            if (this.statBoxGraphics[num] && this.statBoxInfo[num]) {
                const info = this.statBoxInfo[num];
                const boxGraphics = this.statBoxGraphics[num];
                
                // 清除原有绘制
                boxGraphics.clear();
                
                // 重新绘制为默认白色背景
                boxGraphics.fillStyle(0xffffff, 1); // 白色填充
                boxGraphics.fillRoundedRect(info.x, info.y, info.width, info.height, info.borderRadius);
                
                // 绘制默认边框
                boxGraphics.lineStyle(1, 0xcccccc, 1); // 浅灰色边框
                boxGraphics.strokeRoundedRect(info.x, info.y, info.width, info.height, info.borderRadius);
            }
        }
    }

    /**
     * 设置键盘输入事件监听
     */
    setupKeyboardInput() {
        // 使用键盘事件监听器，支持所有按键
        this.input.keyboard.on('keydown', (event) => {
            const key = event.key;
            
            // 处理数字键 1-9
            const num = parseInt(key);
            if (!isNaN(num) && num >= 1 && num <= 9) {
                this.handleNumberInput(num);
                return;
            }
            
            // 处理删除键（Backspace 和 Delete）
            if (key === 'Backspace' || key === 'Delete') {
                this.handleDeleteInput();
                return;
            }
        });
    }

    /**
     * 处理数字输入
     * @param {number} num - 输入的数字 (1-9)
     */
    handleNumberInput(num) {
        // 检查是否有选中的单元格
        if (!this.selectedCell) {
            console.log('请先选择一个单元格');
            return;
        }

        const { row, col } = this.selectedCell;
        const cell = this.gridCells[row][col];

        // 检查单元格是否固定（题目给定的数字不能修改）
        if (cell.isFixed) {
            console.log('此单元格是题目给定的，不能修改');
            return;
        }

        // 更新单元格的值
        cell.value = num;
        cell.text.setText(num.toString());
        cell.text.setColor('#0066ff'); // 蓝色，表示用户填入
        cell.text.setFontStyle('bold');

        this.highlightSelected(row, col);
        
        // 更新统计数据
        this.updateStatistics();

        console.log(`在 (${row}, ${col}) 填入数字: ${num}`);
    }

    /**
     * 处理删除输入（清空单元格）
     */
    handleDeleteInput() {
        // 检查是否有选中的单元格
        if (!this.selectedCell) {
            return;
        }

        const { row, col } = this.selectedCell;
        const cell = this.gridCells[row][col];

        // 检查单元格是否固定
        if (cell.isFixed) {
            console.log('此单元格是题目给定的，不能删除');
            return;
        }

        // 清空单元格
        cell.value = 0;
        cell.text.setText('');
        
        // 更新统计数据
        this.updateStatistics();
        
        console.log(`清空了 (${row}, ${col}) 的数字`);
    }
}

// Phaser 配置
const config = {
    type: Phaser.WEBGL,
    width: 600,
    height: 700, // 增加高度以容纳统计面板
    backgroundColor: '#eeeeee',
    scene: GameScene
};

const game = new Phaser.Game(config);