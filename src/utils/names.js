// 妈妈的真实名字——这是唯一正确答案
export const MOM_NAME = '景霞女士';

const DECOY_NAMES = [
  '刘亦菲', '杨幂', '迪丽热巴', '赵丽颖', '高圆圆',
  '巩俐', '景甜', '刘诗诗', '倪妮', '周迅', '林志玲', '章子怡',
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 返回打乱顺序的选项列表，固定包含妈妈的名字 + count-1 个随机女明星名字
export function getMomQuizOptions(count = 4) {
  const decoys = shuffle(DECOY_NAMES).slice(0, count - 1);
  return shuffle([MOM_NAME, ...decoys]);
}
