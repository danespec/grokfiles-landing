(() => {
 const daily=document.getElementById('desk-daily');
 if (!daily) return;
 const choices=[
   ['EFTA00013764','The December 7 email'],
   ['EFTA00039416','The March 2020 discovery letter'],
   ['EFTA00016622','The FAA aircraft records compilation']
 ];
 const [id,title]=choices[Math.floor(Date.now()/86400000)%choices.length];
 daily.textContent=title+' · '+id;
 daily.href='/archive/'+id;
})();
