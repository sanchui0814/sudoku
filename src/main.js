import Phaser from 'phaser';

// 场景类 (Scene)
class MainScene extends Phaser.Scene {
    constructor() {
        super('MainScene');
    }

    // 1. 资源加载
    preload() {
        // 示例：加载一张图片，这里你需要替换成实际的图片路径
        // this.load.image('logo', 'assets/phaser3-logo.png'); 
    }

    // 2. 游戏对象创建
    create() {
        // 在屏幕中心添加一个文本
        const centerX = this.scale.width / 2;
        const centerY = this.scale.height / 2;

        this.add.text(centerX, centerY, 'Hello Phaser 3 with pnpm & Vite!', { 
            fontSize: '40px', 
            fill: '#0FF' 
        }).setOrigin(0.5); // 设置原点居中

        // 判断当前使用的渲染器类型
        const rendererType = this.game.renderer.type;
        const rendererName = rendererType === Phaser.WEBGL ? 'WebGL' : 'Canvas';
        
        // 在控制台输出渲染器信息
        console.log('当前渲染器类型:', rendererName);
        console.log('渲染器对象:', this.game.renderer);
        console.log('渲染器类型常量:', rendererType);
        
        // 在屏幕上显示渲染器类型
        this.add.text(centerX, centerY + 80, `渲染器: ${rendererName}`, {
            fontSize: '24px',
            fill: '#FF0'
        }).setOrigin(0.5);
    }

    // 3. 游戏循环 (可选，如果需要实时更新)
    update(time, delta) {
        // 游戏运行逻辑
    }
}

// 游戏配置
const config = {
    type: Phaser.AUTO, // 自动选择 WebGL 或 Canvas
    width: 800,
    height: 600,
    backgroundColor: '#333',
    parent: 'phaser-pnpm-project', // 可选：指定画布要插入的 DOM 元素ID
    scene: [MainScene],
    physics: {
        default: 'arcade',
        arcade: {
            debug: true // 调试模式，显示碰撞框
        }
    }
};

// 启动游戏
new Phaser.Game(config);