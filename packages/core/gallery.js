// Button command, caption, representative time in the actual desktop clip (ms),
// and the clip name when the command triggers a different action.
(function(root){
 const gallery=[
  ['stretch','伸懒腰',470],['curtsy','整理裙摆',830],['hum','哼歌',1130],['proud','得意',380],
  ['pout','鼓脸',450],['surprise','星星眼',430],['wave','招手',430],['dance','跳舞',530],
  ['celebrate','跳起来',465,'jump'],['peek','探头',370],['tail-sway','摆尾巴',470],['curl','打盹',2240],
  ['think','托腮想想',590],['dictionary','查词典',560],['review','再看一遍',690],['sorry','道歉',595],
  ['shock','吓一跳',235],['sad','委屈',507],['protest','抗议',320],['sneak','偷吃',770],
  ['feed','吃点心',860,'eat'],['meal-break','吃饭团',1050],['token-game','拼字',1390],['satisfied','吃饱了',310]
 ];
 if(typeof module==='object')module.exports=gallery;
 else root.petGallery=gallery;
})(globalThis);
