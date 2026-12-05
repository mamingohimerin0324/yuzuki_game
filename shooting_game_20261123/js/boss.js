/* ==========================
   BOSS
========================== */
let bossLaserFrames = 0;
let bossLaserCooldown = 0;
let stageBossDefeated = false;

let boss = null;
let bossSpawned = false;
let bossWarningActive = false;

let warningFrames = 0;
let bossShotFrames = 0;

const MAX_ENEMY_BULLETS = 50;

let lastBossHp = -1;
let nextStageMessageTimeoutId = null;
let gameClearTimeoutId = null;

/* ==========================
   RESET
========================== */

function clearStageTimers() {

    if (nextStageMessageTimeoutId !== null) {

        clearTimeout(nextStageMessageTimeoutId);
        nextStageMessageTimeoutId = null;
    }

    if (gameClearTimeoutId !== null) {

        clearTimeout(gameClearTimeoutId);
        gameClearTimeoutId = null;
    }
}

function resetBossState() {

    clearStageTimers();

    stageBossDefeated = false;

    boss = null;
    bossSpawned = false;
    bossWarningActive = false;

    warningFrames = 0;
    bossShotFrames = 0;

    lastBossHp = -1;

    bullets.length = 0;
    enemyBullets.length = 0;

    bossContainer.classList.add(
        "hidden"
    );

    bossFill.style.width = "100%";
}

/* ==========================
   WARNING
========================== */

function triggerBossWarning() {

    if (
        bossSpawned ||
        bossWarningActive ||
        stageBossDefeated
    ) {
        return;
    }

    clearStageTimers();
    stageMessageTimer = 0;
    stageMessage = "";

    bossWarningActive = true;

    warningFrames = 60;

    /* 安全のため全部クリア */
    bullets.length = 0;
    enemies.length = 0;
    enemyBullets.length = 0;
}

/* ==========================
   BOSS SPAWN
========================== */

function finalizeBossSpawn() {

    bossWarningActive = false;

    bossSpawned = true;

    stageBossDefeated = false;

    bossShotFrames = 0;

    bossContainer.classList.remove(
        "hidden"
    );

    const bossHp =
        STAGE_BOSS_HP[stage];

    boss = {
        image: bossImages[stage] || bossImages[1],

        x: Math.max(
            80,
            canvas.width - 280
        ),

        y: Math.max(
            0,
            canvas.height / 2 - 100
        ),

        width: 240,
        height: 200,

        hp: bossHp,
        maxHp: bossHp,

        speed:
            3 +
            (stage - 1) * 0.35,

        dir: 1,
        // 追加
        xDir: 1,
        rotation: 0
    };
    lastBossHp = boss.hp;

    bossFill.style.width =
        "100%";

    startShake(
        6,
        12
    );

    try {

        if (
            audioCtx &&
            audioCtx.state === "running"
        ) {

            setBGMMode("boss");
        }

    } catch (e) {

        console.error(
            "Boss BGM Error",
            e
        );
    }
}

/* ==========================
   WARNING COUNTDOWN
========================== */

function updateWarningCountdown() {

    if (
        warningFrames <= 0
    ) {
        return false;
    }

    warningFrames--;

    if (
        warningFrames === 0
    ) {

        finalizeBossSpawn();
    }

    return true;
}
function destroyBoss() {
    bossLaserFrames = 0;
    bossLaserCooldown = 0;
    for (let k = 0; k < 5; k++) {

        createExplosion(
            boss.x + Math.random() * boss.width,
            boss.y + Math.random() * boss.height,
            "#ff2200",
            5
        );
    }

    startShake(16, 30);

    score += 1000;

    boss = null;

    bullets.length = 0;
    enemies.length = 0;
    enemyBullets.length = 0;
    items.length = 0;

    bossSpawned = false;
    bossWarningActive = false;
    warningFrames = 0;
    bossShotFrames = 0;

    bossContainer.classList.add("hidden");

    setBGMMode("normal");

    stageBossDefeated = true;

    clearStageTimers();

    if (stage >= MAX_STAGE) {

        showStageMessage(
            "GAME CLEAR",
            90
        );

        gameClearTimeoutId =
            setTimeout(() => {

                gameClearTimeoutId = null;

                gameClear();

            }, 1200);

    } else {

        const clearedStage = stage;
        const nextStage = stage + 1;

        showStageMessage(
            "STAGE " +
            clearedStage +
            " CLEAR",
            120
        );

        stage++;

        stageStartScore = score;

        stageBossDefeated = false;

        if (typeof enemySpawnFrames !== "undefined") {
            enemySpawnFrames = 0;
        }

        player.hp = player.maxHp;

        if (typeof lastPlayerHp !== "undefined") {
            lastPlayerHp = -1;
        }

        updateStageDisplay();
        updateStageTheme();

        nextStageMessageTimeoutId =
            setTimeout(() => {

                nextStageMessageTimeoutId = null;

                if (
                    !gameRunning ||
                    bossSpawned ||
                    bossWarningActive
                ) {
                    return;
                }

                showStageMessage(
                    "STAGE " +
                    nextStage +
                    " START",
                    90
                );

            }, 2000);
    }
}
/* ==========================
   UPDATE
========================== */

function updateBoss() {

    if (!boss) {
        return;
    }

    if (
        laserFrames > 0 &&
        hit(
            {
                x: player.x + player.width,
                y: player.y + player.height / 2 - 4,
                width: canvas.width,
                height: 8
            },
            boss
        )
    ) {
        boss.hp -= 1;
        if (boss.hp <= 0) {
            destroyBoss();
            return;
        }
    }

    /* 移動 */
    // STAGE1
    if (stage === 1) {

        boss.y += boss.speed * boss.dir;

        if (
            boss.y < 0 ||
            boss.y + boss.height > canvas.height
        ) {
            boss.dir *= -1;
        }
    }

    // STAGE2
    else if (stage === 2) {

        boss.rotation += 0.03;

        boss.y += boss.speed * boss.dir;

        boss.x += 1.5 * boss.xDir;

        if (
            boss.y < 0 ||
            boss.y + boss.height > canvas.height
        ) {
            boss.dir *= -1;
        }

        if (
            boss.x < canvas.width * 0.7 ||
            boss.x + boss.width > canvas.width
        ) {
            boss.xDir *= -1;
        }
    }
    // STAGE3
    else if (stage === 3) {

        boss.rotation += 0.04;

        boss.y += boss.speed * boss.dir;
        boss.x += 2 * boss.xDir;

        if (
            boss.y < 0 ||
            boss.y + boss.height > canvas.height
        ) {
            boss.dir *= -1;
        }

        if (
            boss.x < canvas.width * 0.55 ||
            boss.x + boss.width > canvas.width
        ) {
            boss.xDir *= -1;
        }
    }
    // STAGE4
    else if (stage === 4) {

        boss.rotation += 0.05;

        boss.y += boss.speed * boss.dir;

        boss.x += 3 * boss.xDir;

        if (
            boss.y < 0 ||
            boss.y + boss.height > canvas.height
        ) {
            boss.dir *= -1;
        }

        if (
            boss.x < canvas.width * 0.4 ||
            boss.x + boss.width > canvas.width
        ) {
            boss.xDir *= -1;
        }

        bossLaserCooldown++;

        if (bossLaserCooldown >= 180) {
            bossLaserCooldown = 0;
            bossLaserFrames = 90;
        }
    }

    if (bossLaserFrames > 0) {
        bossLaserFrames--;
    }
    if (
        stage === 4 &&
        bossLaserFrames > 0
    ) {

        const laserRect = {
            x: 0,
            y: boss.y +
                boss.height / 2 - 6,
            width: boss.x,
            height: 12
        };

        if (hit(player, laserRect)) {

            player.hp -= 1;
        }
    }
    /* 発射 */

    bossShotFrames++;

    const shotInterval =
        Math.max(
            36,
            60 -
            (
                stage - 1
            ) * 6
        );

    if (
        bossShotFrames >=
        shotInterval
    ) {

        bossShotFrames = 0;

        /* 弾の広がり方（ステージ1〜2: ±2、ステージ3: ±3、ステージ4以上: ±4） */
        let spread = 2;
        if (stage === 2) {
            spread = 3;
        }
        if (stage === 3) {

            spread = 3;

        } else if (
            stage >= 4
        ) {

            spread = 4;
        }

        const dyStep = stage >= 3 ? 1.05 : 1.1;

        for (
            let i = -spread;
            i <= spread;
            i++
        ) {

            if (
                enemyBullets.length >=
                MAX_ENEMY_BULLETS
            ) {

                enemyBullets.shift();
            }

            enemyBullets.push({

                x: boss.x,

                y:
                    boss.y +
                    boss.height / 2,

                width: 14,
                height: 14,

                dx: -5.5,

                dy: i * dyStep
            });
        }
    }

    /* 弾命中 */

    for (
        let bi =
            bullets.length - 1;
        bi >= 0;
        bi--
    ) {

        const bullet =
            bullets[bi];

        if (!bullet) {
            continue;
        }

        if (
            hit(
                bullet,
                boss
            )
        ) {

            if (!bullet.piercing) {
                bullets.splice(bi, 1);
            }

            boss.hp--;

            startShake(
                2,
                4
            );

            if (boss.hp <= 0) {
                destroyBoss();
                break;
            }

        }
    }

    /* HP BAR */

    if (
        boss &&
        boss.hp !==
        lastBossHp
    ) {

        lastBossHp =
            boss.hp;

        bossFill.style.width =
            (
                boss.hp /
                boss.maxHp
            ) * 100 + "%";
    }
}

/* ==========================
   DRAW
========================== */

function drawBoss() {

    if (!boss || !boss.image) {
        return;
    }

    ctx.save();

    ctx.translate(
        boss.x + boss.width / 2,
        boss.y + boss.height / 2
    );

    ctx.rotate(
        boss.rotation || 0
    );

    ctx.drawImage(
        boss.image,
        -boss.width / 2,
        -boss.height / 2,
        boss.width,
        boss.height
    );

    ctx.restore();
    if (
        stage === 4 &&
        bossLaserFrames > 0
    ) {

        ctx.save();

        ctx.fillStyle = "#ff0066";

        ctx.shadowColor = "#ff0066";
        ctx.shadowBlur = 20;

        ctx.fillRect(
            0,
            boss.y + boss.height / 2 - 6,
            boss.x,
            12
        );

        ctx.restore();
    }
}