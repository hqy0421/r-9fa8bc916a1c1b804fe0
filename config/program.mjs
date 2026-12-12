const tide = {
  id: 'tide',
  label: '潮痕陈列',
  stamp: 'TH-26',
  venue: '一号岸线展厅',
  lead: '盐迹主板',
  intro: '潮痕留下盐结晶与退水的日期。选取任一面板，核对它在展线中的位置。',
  panels: [
    {
      id: 'salt',
      name: '盐迹主板',
      reference: '盐痕一号',
      year: 1938,
      excerpt: '盐线保留了堤岸补筑时的高度。标尺上的最外一圈对应修筑前的堤面。',
      caption: '盐尺 A · 西段工作面',
      print: '半开绢纸 · 主廊左侧',
      voices: ['收音 08 保存了旧码头退潮时的木板声。', '第二段录音在亭外补录。'],
      readings: ['对照工作尺的刻度，确认补筑发生在旧盐线以上。', '港湾档案所记涨幅采用的是港口基面。']
    },
    {
      id: 'jetty',
      name: '栈桥侧板',
      reference: '栈桥二号',
      year: 1956,
      excerpt: '木栈桥的末节后来移到内港。展品表面深色的环纹来自长期水浸。',
      caption: '构件 B · 坡口接缝',
      print: '窄版亚麻纸 · 内港转角',
      voices: ['收音 19 记录了一次修复交接。', '补录仅保留现场嗓音。'],
      readings: ['对照构件和原始拓片的纹路，左边保留了榫眼。', '旧桥的内外方向按进港航线记录。']
    }
  ]
};

const loom = {
  id: 'loom',
  label: '梭影陈列',
  stamp: 'SY-26',
  venue: '二号工艺展厅',
  lead: '机杼主板',
  intro: '两块展板依次展示木梭和织纹。请先核对展品出处，再查看深读材料。',
  panels: [
    {
      id: 'shuttle',
      name: '机杼主板',
      reference: '织机四号',
      year: 1964,
      excerpt: '两只木梭原先成对使用。顺向纹较直的一只留下了反复抛梭的磨痕。',
      caption: '木梭 C · 前室长柜',
      print: '半开绢纸 · 前室工作台',
      voices: ['收音 32 记录了示范机第一次落梭。', '工匠口述与示范同期。'],
      readings: ['观察底面磨损范围，可以复核两只木梭的分工。', '修复后的木梭沿用旧藏品号。']
    },
    {
      id: 'weave',
      name: '织纹侧板',
      reference: '练纹九号',
      year: 1972,
      excerpt: '缎面反光方向随纬线改变。打开图录可辨认样片上两处折痕。',
      caption: '织片 D · 内室短柜',
      print: '窄版亚麻纸 · 内室南侧',
      voices: ['收音 46 是手工试样时的节拍。', '片尾保存了校经结束的敲击声。'],
      readings: ['从侧面逆光可以辨认折痕处露出的经线。', '样片边缘的蓝线是后加的参照线。']
    }
  ]
};

export const programs = Object.freeze({ tide, loom });

export function panelById(program, panelId) {
  return program.panels.find(panel => panel.id === panelId) ?? program.panels[0];
}

export function publicationCredits(program, revision) {
  return [
    { role: '展览编务', line: program.venue },
    { role: '藏品编目', line: program.stamp },
    { role: '校样版次', line: revision }
  ];
}

export function panelText(panel) {
  return [panel.reference, panel.caption, panel.excerpt].join(' · ');
}
