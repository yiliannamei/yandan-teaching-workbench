/* ==========================================================
   views-board.js · v4.0 重力便签墙
   为什么给老师这个页面：
   - 老师一天里冒出来的小事（借器材、催回执、约听课）不适合逐条建待办
   - 便签墙是「先扔上去、回头再收」的低负担入口，落位由重力决定，视觉上像真便签
   - 数据服务器模式存 /api/kv?ns=board，全班老师刷新、换设备都在
   ========================================================== */

const BOARD_TIPS = [
  ['先贴后整理', '想到就先贴一张，不超过两行；整理留到放学后。'],
  ['一件事一张', '不要在一张便签里塞三件事，回头分不清哪件没做。'],
  ['谁都能看见', '服务器模式下同组老师共享一面墙，避免重复催同一位家长。'],
  ['用完就取下', '点便签右上角 ×，墙面上只留还没做完的事。']
];

Views.board = () => {
  const on = (typeof phOn === 'function') ? phOn() : true;
  const count = (typeof PH !== 'undefined' && PH.items) ? PH.items.length : 0;

  return `<div class="page ph-page">
    <div class="page-head">
      <div>
        <h1 class="page-title">${skUnderline('便签墙')}</h1>
        <div class="page-sub">随手贴 · 会自己落下来 · 可拖动可甩出 —— 一天里的小事，先扔上去再说</div>
      </div>
      <div class="ph-tools">
        <button class="btn primary sm" data-act="ph-add">${icon('plus')}贴一张</button>
        <button class="btn sm ghost" data-act="ph-shake">重新落下</button>
        <button class="btn sm ghost" data-act="ph-toggle">${on ? '关闭重力' : '开启重力'}</button>
      </div>
    </div>

    ${skHr('wave')}

    <div class="ph-stage">
      <div class="ph-board" id="ph-board" aria-label="重力便签墙">
        <div class="ph-board-hint">
          <b>在这儿贴第一张</b>
          <span>便签会从上方落下、落地回弹；按住可以拖，甩出去也行</span>
        </div>
      </div>
      <div class="ph-side">
        <div class="ph-side-t">${icon('pin')}这面墙怎么用</div>
        <ul class="ph-tip-list">
          ${BOARD_TIPS.map(t => `<li><b>${esc(t[0])}</b><span>${esc(t[1])}</span></li>`).join('')}
        </ul>
        ${skHr('dash')}
        <div class="ph-count"><b>${count}</b> 张便签在墙上</div>
        <div class="ph-note-mini">关闭重力后便签固定在原位，内容与操作完全不受影响；系统「减少动态效果」打开时会自动关闭重力。</div>
      </div>
    </div>

    ${skHrLabel('便签和待办怎么分工', 'wave')}
    <div class="grid g3">
      <div class="card ph-card">
        <div class="card-t">${icon('board')} 便签墙</div>
        <p class="ph-p">临时、碎片、还没想清楚要不要做。特点是<strong>低成本、随手</strong>，适合课间十秒钟。</p>
      </div>
      <div class="card ph-card">
        <div class="card-t">${icon('task')} 待办清单</div>
        <p class="ph-p">有截止日、要留痕、要统计完成率。特点是<strong>可追踪</strong>，适合放进「今日校园」。</p>
      </div>
      <div class="card ph-card">
        <div class="card-t">${icon('cal')} 课表日程</div>
        <p class="ph-p">有固定时间点、要提醒。特点是<strong>按时发生</strong>，适合上课、听课、教研活动。</p>
      </div>
    </div>

    ${skHr('wave')}
    <div class="card ph-why">
      <div class="card-h"><div class="card-t">${icon('bulb')} 为什么用「重力」而不是普通瀑布流</div></div>
      <p class="ph-p">便签的落点由物理决定、每次略有不同，视觉上更接近办公室墙上的真实便签；拖动、甩出、落地回弹让「取下这张」变成肌肉记忆，比在一排按钮里找删除更快。所有动效都遵守系统的「减少动态效果」设置，不会影响可用性。</p>
    </div>
  </div>`;
};
