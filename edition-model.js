// Educational device roles, checked against AppEdition and the current site brief.
export const EDITION_FORMS=Object.freeze({
  phone:{name:'Телефон',width:2.8,height:5.6,method:'Касание',platform:'ANDROID · ОДИН APK',copy:'Разделы под рукой. Коснитесь своей записи на схеме экрана.'},
  tablet:{name:'Планшет',width:5.7,height:3.9,method:'Касание · две ориентации',platform:'ANDROID · ОДИН APK',copy:'Больше пространства для той же задачи. Можно повернуть планшет.'},
  car:{name:'Магнитола',width:6.2,height:3.6,method:'Крупные касания',platform:'ANDROID · ОДИН APK',copy:'Горизонтальная оболочка с крупными областями управления.'},
  tv:{name:'Телевизор',width:6.4,height:3.7,method:'Стрелки · OK · Назад',platform:'ANDROID · ОДИН APK',copy:'Перемещайте фокус стрелками и выбирайте кнопкой OK.'},
  pult:{name:'Пульт',width:2.8,height:5.5,method:'Телефон → телевизор',platform:'ANDROID · EDITION «ПУЛЬТ»',copy:'Телефон передаёт команды. Плеер телефона спит, воспроизведение остаётся на ТВ.'},
  windows:{name:'Windows',width:6.5,height:4.0,method:'Мышь · клавиатура',platform:'WINDOWS · ОТДЕЛЬНАЯ БЕТА',copy:'Самостоятельная версия для компьютера. Её выпуск и звуковой путь отличаются от Android.'}
});

export function editionAction(state,command){
  const next={...state};
  if(['left','up','right','down'].includes(command)){next.focus=(state.focus+(['left','up'].includes(command)?2:1))%3;return next;}
  if(command==='back')return {...next,chosen:null,playing:false};
  const tile=/^tile:([0-2])$/.exec(command);
  if(tile)next.focus=Number(tile[1]);
  if(tile||command==='ok'){next.playing=next.chosen===next.focus?!next.playing:true;next.chosen=next.focus;}
  return next;
}
