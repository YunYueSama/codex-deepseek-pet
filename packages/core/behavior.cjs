'use strict';
const {clips,recoveryClip,stopClip}=require('./motion.js');
const galleryCommands=new Set(require('./gallery.js').map(([command])=>command));

const finishing=new Set(['story-recover','stop-left','stop-right','wake','jump']);
const ACTIONS = Object.freeze({
  'meal-break':[7],'token-game':[20],'tail-sway':[0],'story-recover':[0],
  'stop-left':[0],'stop-right':[0],wake:[0],
  dictionary:[24],waiting:[6],understood:[4],recheck:[24],drag:[14],fall:[14],land:[0],
  shift:[0],settle:[0],breathe:[0],curtsy:[0],
  idle: [0, 1, 0], think: [2, 2, 3], proud: [4, 4, 6], happy: [5, 5, 10], hungry: [6, 6, 7],
  eat: [6, 7, 7, 5], protest: [8, 8, 4], sad: [9, 9, 0], wave: [10, 10, 0], sleep: [11],
  left: [12], right: [13], surprise: [14, 14, 0], jump: [5, 15, 5],
  peek: [16, 17, 18, 19], dance: [28, 29, 28, 29], stretch: [1, 30, 5],
  sneak: [20, 21, 22, 23], satisfied: [7, 23], review: [2, 24, 3],
  shock: [0, 25, 14], pout: [8, 26, 4], sorry: [9, 27, 0], hum: [28, 29, 28], curl: [30, 31],
});
const LINES = {
  pet: ['嗯？', '头发刚梳好。', '再摸一下。', '好痒！', '干嘛呀。'],
  eat: ['还有吗？', '我本来只打算尝尝的。', '这块归我了。', '等我嚼完。', '你也吃一口？'],
};
const TIMING=Object.freeze({
  firstMotionMin:3000,firstMotionMax:5000,
  idlePauseMin:5400,idlePauseMax:8800,
  expressivePauseMin:16000,expressivePauseMax:30000,
  firstStoryMin:15000,firstStoryMax:25000,
  storyPauseMin:80000,storyPauseMax:135000,storyCooldown:240000,
});
const between=(random,min,max)=>min+random()*(max-min);
// 每个动作的触发依据集中声明；位移、入睡、拖拽和落地仍由专用事件驱动。
const DAILY = [
 {action:'wave',weight:1,cooldown:90000}, {action:'peek',weight:1.5,cooldown:60000},
 {action:'stretch',weight:2.5,cooldown:65000}, {action:'curtsy',weight:2,cooldown:65000},
 {action:'proud',weight:1,cooldown:110000}, {action:'surprise',weight:1,cooldown:95000,categories:['media','game']},
 {action:'pout',weight:.6,cooldown:180000,categories:['game','other']},
 {action:'shock',weight:.6,cooldown:180000,categories:['game','media']},
 {action:'think',weight:3,cooldown:55000,categories:['code','reading']},
 {action:'dictionary',weight:2,cooldown:85000,categories:['code','reading']},
 {action:'review',weight:3,cooldown:60000,categories:['code','reading']},
 {action:'dance',weight:2,cooldown:120000,categories:['media','game','other']},
 {action:'jump',weight:1,cooldown:90000,categories:['game','other']},
 {action:'sneak',weight:2,cooldown:120000,hungry:true},
 {action:'hungry',weight:2,cooldown:90000,hungry:true},
 {action:'eat',weight:1,cooldown:180000,hungry:true},
 {action:'satisfied',weight:2,cooldown:120000,full:true},
];

/** 唯一的行为仲裁器。用户操作优先，专注/睡眠禁止随机散步；计时以注入时钟测试。 */
class Companion {
  constructor({ now = Date.now, random = Math.random } = {}) {
    this.now = now; this.random = random;
    this.action = 'idle'; this.priority = 0; this.until = 0; this.started = now();
    this.message = ''; this.revision = 0; this.mode = 'company'; this.focusUntil = 0;
    this.energy = 80; this.fullness = 55; this.lastDecay = now(); this.nextIdle = now() + between(this.random,TIMING.firstMotionMin,TIMING.firstMotionMax);
    this.category='other';this.nextExpressive=now()+between(this.random,TIMING.expressivePauseMin,TIMING.expressivePauseMax);
    this.recentIdle=[];this.contextAfter=now()+60000;
    this.cooldowns = new Map(); this.locked = false; this.away = false; this.chatBusy = false;
    this.focusCount = 0;this.panelOpen=false;this.afterRecovery=null;
    this.recovery=null;this.storyCooldowns=new Map();this.nextStory=now()+between(this.random,TIMING.firstStoryMin,TIMING.firstStoryMax);
  }
  pick(items) { return items[Math.floor(this.random() * items.length)]; }
  dailyAction(){
    const pool=DAILY.filter(r=>(!r.categories||r.categories.includes(this.category))&&(!r.hungry||this.fullness<45)&&(!r.full||this.fullness>80)&&!this.recentIdle.includes(r.action)&&this.now()>=(this.cooldowns.get('action:'+r.action)||0));
    let draw=this.random()*pool.reduce((n,r)=>n+r.weight,0);
    for(const r of pool){draw-=r.weight;if(draw<=0)return r;}return null;
  }
  stopWalking(elapsed) {
    if(this.action!=='left'&&this.action!=='right')return;
    const stop=stopClip(this.action,elapsed);
    this.start('stop-'+this.action,'',stop.duration,1,stop);
  }
  play(action, message = '', duration = 4000, priority = 40) {
    if(!ACTIONS[action])return false;
    const now=this.now(),active=now<this.until;
    const next={action,message,duration,priority};
    if(active&&finishing.has(this.action)&&priority<95){
      if(action===this.action||priority<this.priority)return false;
      if(!this.afterRecovery||priority>=this.afterRecovery.priority)this.afterRecovery=next;
      return true;
    }
    if(active&&(priority<this.priority||(action===this.action&&priority===this.priority)))return false;
    if(action!==this.action&&priority<95){
      const recovery=recoveryClip(this.action,now-this.started);
      if(recovery){
        const waking=this.action==='sleep'||this.action==='curl';
        const line=action==='wake'?message:action==='happy'?{
          hum:'咳……刚才哼到哪儿了？','token-game':'……就一口。','meal-break':'我就吃一口，马上回来。'
        }[this.action]||'':'';
        return this.start(waking?'wake':'story-recover',line,recovery.duration,priority,recovery,
          action==='wake'?null:next);
      }
    }
    const c=clips[action];
    return this.start(action,message,c&&!c.loop&&!c.hold?c.duration:duration,priority);
  }
  start(action,message,duration,priority,recovery=null,after=null) {
    this.action=action;this.message=message;this.priority=priority;
    this.recovery=recovery;this.afterRecovery=after;
    this.started = this.now(); this.until = this.started + duration; this.revision++;
    if(['hum','meal-break','token-game'].includes(action)){
      this.storyCooldowns.set(action,this.now()+TIMING.storyCooldown);
      this.nextStory=this.now()+between(this.random,TIMING.storyPauseMin,TIMING.storyPauseMax);
    }
    const rule=DAILY.find(r=>r.action===action);if(rule)this.cooldowns.set('action:'+action,this.now()+rule.cooldown);
    if(action!=='idle')this.nextIdle=this.until+between(this.random,TIMING.idlePauseMin,TIMING.idlePauseMax);
    return true;
  }
  interact(kind) {
    if(kind==='pet'&&this.action==='story-recover'&&this.now()<this.until)return false;
    if (kind === 'drag') return this.play('drag', '', 60000, 100);
    if (kind === 'drop') { this.until = 0; return this.play('protest', '好啦，这里也行。', 2800, 100); }
    if (kind === 'feed') {
      const full = this.fullness >= 90;
      this.fullness = Math.min(100, this.fullness + 12);
      return this.play('eat', full ? '真的吃不下了……留着下一顿。' : this.pick(LINES.eat), 4600, 80);
    }
    if (kind === 'dance') return this.play('dance', '别笑，我刚学的。', 6000, 80);
    if (kind === 'pet') return this.play('happy', this.pick(LINES.pet), 3200, 80);
    if (kind === 'celebrate') return this.play('jump', '嘿嘿……这次还不错吧。', 4000, 80);
    if (galleryCommands.has(kind)) return this.play(kind, kind==='sneak'?'你看见啦？':'', 5000, 80);
    return false;
  }
  hostEvent({type,text}) {
    if(type==='task.failed'&&this.afterRecovery?.action==='understood')this.afterRecovery=null;
    if(type==='task.failed'&&this.action==='understood'){this.until=0;this.play('idle','',0,0);}
    if(this.mode!=='company'||this.locked||this.away||this.panelOpen||this.chatBusy||['drag','fall','land'].includes(this.action))return false;
    if(type==='pet.say')return this.play('idle',text,3200,85);
    const action={'task.thinking':'think','task.tool_call':'dictionary','task.test_running':'waiting','task.succeeded':'understood','task.failed':'recheck'}[type];
    if(!action)return false;
    return this.play(action,'',action==='recheck'?3000:5000,85);
  }
  setMode(mode, minutes = 25) {
    if (!['company', 'focus', 'quiet'].includes(mode)) return false;
    this.mode = mode; this.focusUntil = mode === 'focus' ? this.now() + Math.max(1, Math.min(120, minutes)) * 60000 : 0;
    if(finishing.has(this.action)){this.afterRecovery=null;this.priority=0;}
    else this.until=0;
    this.play('idle', mode === 'focus' ? '到点叫你。' : '', 3500, 60);
    if(mode==='company')this.nextIdle=this.until+between(this.random,TIMING.firstMotionMin,TIMING.firstMotionMax);
    return true;
  }
  context({ idleSeconds = 0, locked = false, fullscreen = false, category = 'other' } = {}) {
    this.locked = locked || fullscreen;this.category=category;
    if (locked) return;
    // 正在走路时，环境事件留到站稳再处理。进入离开状态会先触发收步。
    if(this.action==='left'||this.action==='right'){
      if(idleSeconds>=180)this.away=true;
      return;
    }
    if (idleSeconds >= 180 && !this.chatBusy) {
      this.away = true;
      // 原生探针重复报告空闲时保留动画起点，避免每三秒重新播放入睡过程。
      if (this.action !== 'sleep') this.play('sleep', '', 8000, 20);
      return;
    }
    if (this.away && idleSeconds < 5) {
      this.away = false;
      if(this.action==='sleep')this.play('wake', '我醒着呢……刚才只是闭了一下眼睛。', 3500, 50);
      return;
    }
    if (!this.canWander() || this.action!=='idle' || this.now()<this.contextAfter) return;
    const lines = {
      code: ['settle', ''],
      media: ['happy', ''],
      game: ['proud', ''],
      reading: ['breathe', ''],
    };
    if (lines[category] && this.now() >= (this.cooldowns.get(category) || 0)) {
      if (this.play(...lines[category], 3500, 10)) {this.cooldowns.set(category, this.now() + 15 * 60000);this.contextAfter=this.now()+180000;}
    }
  }
  tick() {
    const now = this.now();
    if(this.afterRecovery&&now>=this.until){
      const {action,message,duration,priority}=this.afterRecovery;this.afterRecovery=null;
      this.play(action,message,duration,priority);
    }
    const elapsed = Math.max(0, now - this.lastDecay);
    this.fullness = Math.max(0, this.fullness - elapsed / 600000);
    this.lastDecay = now;
    if (this.focusUntil && now >= this.focusUntil) {
      this.focusUntil = 0; this.mode = 'company'; this.focusCount++;
      this.play('stretch', '时间到了。起来走两步？', 5500, 70);
    }
    if (now >= this.until && !this.chatBusy && this.action !== 'idle' && !(this.away && this.action === 'sleep')) this.play(['sleep','curl'].includes(this.action)?'wake':'idle', '', 0, 0);
    if (now >= this.nextIdle && !this.locked && !this.away && !this.chatBusy && !this.panelOpen && this.mode === 'company' && now >= this.until) {
      // 页面环境增加偏好，不把其他剧情永久排除；低饱腹时优先休息吃东西。
      const storyCandidates=this.fullness<35?['meal-break','meal-break','hum','token-game']:this.category==='media'?['hum','hum','token-game','meal-break']:this.category==='game'?['token-game','token-game','hum','meal-break']:['hum','token-game','meal-break'];
      const atWork=['code','reading'].includes(this.category);
      const available=storyCandidates.filter(a=>(!atWork||a!=='hum')&&now>=(this.storyCooldowns.get(a)||0));
      if(now>=this.nextStory&&available.length){
        const action=this.pick(available);this.play(action,'',5000,5);
        this.nextExpressive=this.until+between(this.random,TIMING.expressivePauseMin,TIMING.expressivePauseMax);return this.snapshot();
      }
      // 3–5 秒后可动一下，但短表演与小剧情有独立冷却，不把待机变成连续演出。
      let expressive=null;
      if(now>=this.nextExpressive){
        this.nextExpressive=now+between(this.random,TIMING.expressivePauseMin,TIMING.expressivePauseMax)*(atWork?1.25:1);
        expressive=this.dailyAction()?.action;
      }
      const candidates=['shift','settle','breathe','tail-sway'].filter(a=>!this.recentIdle.slice(-2).includes(a));
      const action=expressive||this.pick(candidates.length?candidates:['shift']);
      this.play(action,'',clips[action].hold?clips[action].duration+450:3200,5);

      this.recentIdle=[...this.recentIdle,action].slice(-3);
    }
    return this.snapshot();
  }
  canWander() { return !this.locked && !this.away && !this.chatBusy && !this.panelOpen && this.mode === 'company' && this.now() >= this.until; }
  snapshot() {
    return { action: this.action, frames: ACTIONS[this.action], message: this.message, started: this.started,
      until: this.until, revision: this.revision, mode: this.mode, focusUntil: this.focusUntil,
      fullness: Math.round(this.fullness), focusCount: this.focusCount, chatBusy: this.chatBusy,recovery:this.recovery,
      nextAction:this.afterRecovery?.action };
  }
}
module.exports = { Companion, ACTIONS, DAILY, TIMING };
