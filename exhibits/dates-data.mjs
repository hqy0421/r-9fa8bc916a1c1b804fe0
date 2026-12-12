const register = {
  salt: { edition: '岸线观看手册', confidence: '档案条目 08' },
  jetty: { edition: '港湾画册重编', confidence: '档案条目 19' },
  shuttle: { edition: '原样机目录', confidence: '档案条目 32' },
  weave: { edition: '织物口述图录', confidence: '档案条目 46' }
};

export function noteFor(panel) {
  return register[panel.id] ?? { edition: '展务手册', confidence: panel.reference };
}

export async function awaitIndex() {
  await new Promise(resolve => setTimeout(resolve, 1220));
  return register;
}
