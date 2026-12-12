import { assets } from '../config/catalog.mjs';

const destinations = {
  正文: '编务组',
  校读: '藏品登记组',
  深读: '资料组',
  补充: '录音组',
  装订: '印装组',
  物料: '物料组'
};

function issue(event, index) {
  const asset = assets[event.asset];
  const dependency = event.missing?.map(name => assets[name]?.label ?? name).join('、');
  const kind = event.type === 'dependency-missing' ? '依赖接续' : '材料到达';
  return {
    line: index + 1,
    asset: event.asset,
    file: asset?.file ?? event.file ?? '未定位',
    title: asset?.label ?? event.name ?? '脚本异常',
    owner: destinations[asset?.role] ?? '展务组',
    kind,
    markedAt: event.at,
    detail: dependency ? '等待 ' + dependency : '检查该材料的本机响应'
  };
}

export function repairTicket(snapshot) {
  const issues = snapshot.events.filter(event => (
    event.type === 'dependency-missing' ||
    event.type === 'script-unavailable' ||
    event.type === 'script-exception'
  ));
  return issues.map(issue);
}

export function openingNote(snapshot) {
  return {
    mark: snapshot.summary.openingLabel,
    at: snapshot.summary.openingAt,
    actionAt: snapshot.summary.firstActionAt,
    errors: snapshot.summary.failures
  };
}
