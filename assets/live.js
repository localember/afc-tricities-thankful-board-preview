/* February board notes, shared by the patient iPad, the staff screen, and the TV. */
(function(){
  var URL='https://api.npoint.io/96b850e7a77b51e62314';
  var state={rev:0,notes:[]};
  var listeners=[];
  var error=false;
  function notify(){listeners.forEach(function(fn){try{fn();}catch(e){}});}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function get(){
    return fetch(URL+'?t='+Date.now(),{cache:'no-store',headers:{Accept:'application/json'}}).then(function(r){
      if(!r.ok) throw new Error('load');
      return r.json();
    }).then(function(data){
      if(!data||!Array.isArray(data.notes)) throw new Error('shape');
      state=data;error=false;return data;
    }).catch(function(e){error=true;throw e;});
  }
  function put(data){
    return fetch(URL,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(data)}).then(function(r){
      if(!r.ok) throw new Error('save');
      return r.json();
    }).then(function(data){
      if(!data||!Array.isArray(data.notes)) throw new Error('shape');
      state=data;error=false;return data;
    }).catch(function(e){error=true;throw e;});
  }
  function landed(fresh,expect){
    if(!expect) return true;
    var notes=fresh.notes||[];
    if(expect.removed) return !notes.some(function(n){return n.id===expect.id;});
    var n=null;
    notes.forEach(function(item){if(item.id===expect.id) n=item;});
    if(!n) return false;
    if(expect.status&&n.status!==expect.status) return false;
    if(expect.text!=null&&n.text!==expect.text) return false;
    return true;
  }
  function change(mutator){
    var tries=0;
    function once(){
      tries++;
      return get().then(function(data){
        var copy=JSON.parse(JSON.stringify(data));
        var expect=mutator(copy);
        if(expect===false) return data;
        if(!Array.isArray(copy.notes)||copy.notes.length<data.notes.length-1) throw new Error('drop');
        copy.rev=(data.rev||0)+1;
        return put(copy).then(function(saved){
          if(landed(saved,expect)){notify();return saved;}
          if(tries<5) return new Promise(function(res){setTimeout(function(){res(once());},150*tries);});
          throw new Error('conflict');
        });
      });
    }
    return once();
  }
  function clip(s){return String(s||'').trim().slice(0,120);}
  window.Live={
    get error(){return error;},
    all:function(){return state.notes||[];},
    esc:esc,
    add:function(note){
      note=note||{};
      var item={id:'n'+Date.now()+Math.floor(Math.random()*1000),type:note.type==='ink'?'ink':'text',text:clip(note.text),status:'pending',sample:false,ts:Date.now()};
      if(item.type==='ink'){
        if(typeof note.img!=='string'||note.img.indexOf('data:image/png')!==0||note.img.length>180000) throw new Error('img');
        item.img=note.img;item.text='';
      }else if(item.text.length<2) throw new Error('short');
      return change(function(d){d.notes.push(item);return {id:item.id,status:'pending',text:item.text};});
    },
    update:function(id,patch){
      patch=patch||{};
      return change(function(d){
        var hit=false;
        d.notes.forEach(function(n){
          if(n.id!==id) return;
          hit=true;
          if(patch.status) n.status=patch.status;
          if(patch.approvedTs) n.approvedTs=patch.approvedTs;
          if(patch.text!=null) n.text=clip(patch.text);
        });
        if(!hit) return false;
        return {id:id,status:patch.status||null,text:patch.text!=null?clip(patch.text):null};
      });
    },
    remove:function(id){
      return change(function(d){
        var before=d.notes.length;
        d.notes=d.notes.filter(function(n){return n.id!==id;});
        if(d.notes.length===before) return false;
        return {id:id,removed:true};
      });
    },
    onChange:function(fn){listeners.push(fn);},
    start:function(){
      function tick(){get().then(notify).catch(function(){notify();});}
      tick();
      setInterval(function(){if(document.hidden) return;tick();},5000);
      document.addEventListener('visibilitychange',function(){if(!document.hidden)tick();});
    }
  };
})();
