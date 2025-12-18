// 游戏配置
const config = {
    type: Phaser.AUTO,
    width: 400,
    height: 600,
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 0 }, // 初始重力设为0，开始游戏后再增加
            debug: false
        } 
    },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

const game = new Phaser.Game(config);

// 游戏变量
let bird;
let pipes;
let score = 0;
let scoreText;
let isGameOver = false;
let isGameStarted = false;
let pipeTimer;

// 1. 预加载资源
function preload() {
    // 为了方便演示，这里我们使用 Phaser 的图形绘制功能生成临时“图片”
    // this.load.image('bird', '/assets/bird.png');
    
    // 生成小鸟纹理 (黄色圆形)
    let graphics = this.make.graphics({ x: 0, y: 0, add: false });
    // 1. 绘制尾巴 (Tail) - 画在最底层
    // 使用深一点的黄色，画一个向左指的三角形
    graphics.fillStyle(0xdeb887, 1); // 浅褐色/深黄
    // 参数：x1,y1, x2,y2, x3,y3 (三个顶点的坐标)
    graphics.fillTriangle(5, 22, 20, 15, 20, 29);

    // 2. 绘制背后的翅膀 (Back Wing)
    // 画在身体上方一点点，模拟另一边的翅膀
    graphics.fillStyle(0xffecb3, 1); // 淡奶油色
    graphics.fillEllipse(20, 10, 16, 10); 

    // 3. 绘制身体 (Body)
    graphics.fillStyle(0xffd700, 1); // 金黄色
    // x=25, y=20, 半径=15 (身体稍微右移，给尾巴腾位置)
    graphics.fillCircle(25, 20, 15); 

    // 4. 绘制正面的翅膀 (Front Wing)
    // 这是一个白色的椭圆，代表身侧的主翅膀
    graphics.fillStyle(0xffffff, 1); // 白色
    graphics.fillEllipse(20, 24, 18, 12);

    // 5. 绘制眼睛 (Eye)
    graphics.fillStyle(0xffffff, 1); // 眼白
    graphics.fillCircle(30, 15, 6); 
    graphics.fillStyle(0x000000, 1); // 眼珠
    graphics.fillCircle(32, 15, 2); 

    // 6. 绘制嘴巴 (Beak)
    graphics.fillStyle(0xff5722, 1); // 橙红色
    // x=38, y=22 (嘴巴在身体最右侧)
    graphics.fillEllipse(38, 22, 14, 10); 

    // 生成纹理 (尺寸调整为 50x45 以包含尾巴和翅膀)
    graphics.generateTexture('bird', 50, 45);

   // 生成管道纹理 (绿色长条)
    // 1. 清理并准备绘制管道
    graphics.clear();
    const pipeWidth = 50;
    const pipeHeight = 600; // 足够长的管道主体

    // 顶部和底部的边缘配置
    const capWidth = 60;
    const capHeight = 30;
    const capXOffset = (pipeWidth - capWidth) / 2; // 居中偏移量: -5

    // 2. 绘制管道主体 (深绿色/草绿色)
    graphics.fillStyle(0x7ac70c, 1); // 草绿色
    graphics.fillRect(0, 0, pipeWidth, pipeHeight); 

    // 3. 绘制管道阴影/高光 (增加立体感)
    graphics.fillStyle(0x579308, 1); // 深绿色阴影
    graphics.fillRect(0, 0, 5, pipeHeight); // 左侧阴影
    graphics.fillStyle(0xa1e03a, 1); // 浅绿色高光
    graphics.fillRect(pipeWidth - 5, 0, 5, pipeHeight); // 右侧高光

    // --- 4. 绘制管道顶部边缘 (Pipe Cap/Lip at Y=0) ---
    
    // 4a. 绘制顶部边缘的主体
    graphics.fillStyle(0x7ac70c, 1); // 边缘主体颜色
    graphics.fillRect(capXOffset, 0, capWidth, capHeight);

    // 4b. 绘制顶部边缘的阴影/高光
    graphics.fillStyle(0x579308, 1); // 边缘底部阴影线 (在 capHeight 处)
    graphics.fillRect(capXOffset, capHeight - 5, capWidth, 5); 
    graphics.fillStyle(0xa1e03a, 1); // 边缘顶部高光线 (在 Y=0 处)
    graphics.fillRect(capXOffset, 0, capWidth, 5); 
    
    // --- 5. 绘制管道底部边缘 (Pipe Cap/Lip at Y=600) ---
    
    // 5a. 绘制底部边缘的主体
    // 注意：这个边缘是从 pipeHeight 向上画 capHeight
    const bottomCapY = pipeHeight - capHeight;
    graphics.fillStyle(0x7ac70c, 1);
    graphics.fillRect(capXOffset, bottomCapY, capWidth, capHeight);

    // 5b. 绘制底部边缘的阴影/高光
    // 底部边缘的顶部高光线 (在 bottomCapY 处)
    graphics.fillStyle(0xa1e03a, 1); 
    graphics.fillRect(capXOffset, bottomCapY, capWidth, 5); 
    // 底部边缘的底部阴影线 (在 pipeHeight - 5 处)
    graphics.fillStyle(0x579308, 1);
    graphics.fillRect(capXOffset, pipeHeight - 5, capWidth, 5); 


    // 生成纹理 (尺寸不变，仍为 capWidth x pipeHeight)
    graphics.generateTexture('pipe', capWidth, pipeHeight);
}

// 2. 创建场景对象
function create() {
    // 重置状态
    isGameOver = false;
    isGameStarted = false;
    score = 0;

    // 添加背景色
    this.cameras.main.setBackgroundColor('#70c5ce');

    // 添加管道组
    pipes = this.physics.add.group();

    // 添加小鸟
    bird = this.physics.add.sprite(100, 300, 'bird');
    bird.setCollideWorldBounds(true); // 防止飞出边界
    // 稍微缩小一点碰撞体积，手感更好
    bird.body.setSize(24, 24); 

    // 添加分数文本
    scoreText = this.add.text(16, 16, '点击开始', { fontSize: '32px', fill: '#fff', fontStyle: 'bold' });
    scoreText.setDepth(10); // 确保文字在最上层

    // 输入监听 (鼠标点击 或 空格键)
    this.input.on('pointerdown', jump, this);
    this.input.keyboard.on('keydown-SPACE', jump, this);

    // 设置碰撞检测：小鸟撞到管道 -> 游戏结束
    this.physics.add.collider(bird, pipes, hitPipe, null, this);
}

// 3. 游戏循环 (每帧运行)
function update() {
    if (isGameOver) return;

    // 如果小鸟飞出底部或顶部 -> 游戏结束
    if (bird.y > config.height || bird.y < 0) {
        hitPipe.call(this);
    }

    // 旋转小鸟：上升时抬头，下降时低头
    if (isGameStarted) {
        if (bird.body.velocity.y < 0) {
            bird.angle = -20;
        } else if (bird.body.velocity.y > 0) {
            bird.angle += 2; // 下落时慢慢旋转
            if (bird.angle > 90) bird.angle = 90;
        }
    }

    // 清理屏幕外的管道
    pipes.children.iterate(function (pipe) {
        if (pipe && pipe.x < -50) {
            pipe.destroy();
        }
    });
}

// --- 自定义函数 ---

function jump() {
    if (isGameOver) {
        // 游戏结束后点击，重启场景
        this.scene.restart();
        return;
    }

    // 第一次点击，开始游戏
    if (!isGameStarted) {
        isGameStarted = true;
        bird.body.setGravityY(1000); // 开启重力
        scoreText.setText('Score: 0');
        
        // 启动管道生成定时器 (每1.5秒生成一对)
        pipeTimer = this.time.addEvent({
            delay: 1500,
            callback: addRowOfPipes,
            callbackScope: this,
            loop: true
        });
    }

    // 给小鸟一个向上的速度
    bird.setVelocityY(-350);
}

function addOnePipe(x, y) {
    // 创建一个管道
    let pipe = pipes.create(x, y, 'pipe');
    pipe.setOrigin(0, 0); // 设置原点为左上角，方便定位
    pipe.body.allowGravity = false; // 管道不受重力影响
    pipe.setVelocityX(-200); // 管道向左移动
    pipe.setImmovable(true); // 管道不可被推动

    // 简单的计分逻辑：我们通过给管道添加自定义属性来判断是否加过分
    // 实际上更严谨的做法是在管道中间加一个透明的感应区
    pipe.passed = false; 
}

function addRowOfPipes() {
    // 随机决定空隙的位置
    // 假设管道高600，我们在 1 到 5 之间随机选一个位置留空
    let hole = Math.floor(Math.random() * 5) + 1;
    
    // 这里的逻辑是：生成上下两截管道，中间留出空隙
    // 简化版：我们生成一系列方块，除了 hole 的位置不生成
    // 为了适配上面的 generateTexture('pipe', 50, 600)，我们需要调整逻辑
    
    // 更好的逻辑：
    // 1. 确定空隙的中心 Y 坐标
    let gapSize = 150; // 空隙大小
    let gapPosition = Phaser.Math.Between(100, 450); // 空隙垂直位置

    // 上方管道 (y坐标需要通过计算放置在屏幕外一部分)
    // 图片高600。如果 gapPosition 是 200，gapSize是150。上方空隙边缘是 125。
    // 上管道底部要在 125。所以上管道 y = 125 - 600 = -475
    let topPipeY = (gapPosition - gapSize / 2) - 600;
    addOnePipe.call(this, 400, topPipeY);

    // 下方管道
    // 下管道顶部要在 gapPosition + gapSize/2
    let bottomPipeY = gapPosition + gapSize / 2;
    addOnePipe.call(this, 400, bottomPipeY);

    // 增加分数 (简化处理：每生成一次管道就加分，或者使用 update 检测)
    // 为了准确，我们在定时器触发时延迟一点加分，或者在update里检测
    // 这里为了简单，我们使用一个定时器在管道大约通过小鸟时加分
    this.time.delayedCall(2000, () => {
            if (!isGameOver && isGameStarted) {
                score += 1;
                scoreText.setText('Score: ' + score);
            }
    });
}

function hitPipe() {
    if (isGameOver) return;
    
    isGameOver = true;
    this.physics.pause(); // 暂停物理引擎
    bird.setTint(0xff0000); // 小鸟变红
    
    if (pipeTimer) pipeTimer.remove(); // 停止生成管道
    
    scoreText.setText('Game Over\nScore: ' + score + '\n点击重试');
    scoreText.setAlign('center');
    scoreText.setOrigin(0.5, 0.5);
    scoreText.setPosition(config.width/2, config.height/2);
}