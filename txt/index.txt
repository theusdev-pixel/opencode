(function () {
    "use strict";

    /*
     * Slang Translate (sem chave) — Endcord Mobile (Revenge / Bunny)
     *
     * Dicionário PT-BR <-> EN editável + tradução automática (dois endpoints, sem API key).
     * Envio: PT -> EN. Recebimento: EN -> PT. Detecta o idioma sozinho. Sem preview.
     */

    var vd = vendetta;
    var React = vd.metro.common.React;
    var RN = vd.metro.common.ReactNative;
    var h = React.createElement;
    var View = RN.View, Text = RN.Text, Pressable = RN.Pressable,
        ScrollView = RN.ScrollView, TextInput = RN.TextInput, Switch = RN.Switch;
    var FluxDispatcher = vd.metro.common.FluxDispatcher;
    var store = vd.plugin.storage;
    var log = vd.logger;
    var patcher = vd.patcher;

    var DEFAULTS = {
        enabled: true,
        translateSent: true,
        translateReceived: true,
        skipOwn: true,
        showButton: true,
        onlineEnabled: true,
        autoDetect: true,
        dictPTEN: "",
        dictENPT: ""
    };

    var unpatches = [];
    var pendingRedraw = new Set();
    var translations = new Map();
    var inflight = new Map();
    var warnedNetwork = false;
    var ChatButton = null;
    var LanguageIcon = null;

    // ---------------------------------------------------------------- helpers

    function getBunny() {
        try { return typeof window !== "undefined" ? window.bunny : undefined; } catch (e) { return undefined; }
    }

    function moduleAt(path) {
        try {
            var b = getBunny();
            return b && b.metro && typeof b.metro.findByFilePath === "function"
                ? b.metro.findByFilePath(path) : undefined;
        } catch (e) { return undefined; }
    }

    function findStore(name) {
        try { return vd.metro.findByStoreName(name); } catch (e) { return undefined; }
    }

    function myId() {
        try {
            var u = findStore("UserStore").getCurrentUser();
            return u ? String(u.id) : "";
        } catch (e) { return ""; }
    }

    function toast(message, icon) {
        try {
            var id = icon ? vd.ui.assets.getAssetIDByName(icon) : undefined;
            vd.ui.toasts.showToast(String(message), id);
        } catch (e) { /* toast é só cosmetic */ }
    }

    function setting(key) {
        var value = store[key];
        return value === undefined ? DEFAULTS[key] : value;
    }

    function initSettings() {
        Object.keys(DEFAULTS).forEach(function (key) {
            if (store[key] === undefined || typeof store[key] !== typeof DEFAULTS[key]) {
                store[key] = DEFAULTS[key];
            }
        });
    }

    function isOn() { return !!setting("enabled"); }

    function toggleEnabled() {
        store.enabled = !isOn();
        toast(isOn() ? "🌐 Tradução ATIVADA" : "🌐 Tradução DESATIVADA", "LanguageIcon");
    }

    // ------------------------------------------------------------- dictionaries

    // Dicionários nativos: um termo por linha, origem=destino
var BUILTIN_PT_EN_RAW = [
    "kkkkkkkkkk=lol",
    "kkkkkkkkk=lol",
    "kkkkkkkk=lol",
    "kkkkkkk=lol",
    "kkkkkk=lol",
    "kkkkk=lol",
    "kkkk=lol",
    "kkk=lol",
    "kk=lol",
    "kkkkkkkkkkkk=lmao",
    "rs=lol",
    "rsrs=lol",
    "rsrsrs=lol",
    "rsrsrsrs=lol",
    "haha=haha",
    "hahaha=hahaha",
    "hahahaha=hahaha",
    "hehe=hehe",
    "hehehe=hehe",
    "hihi=hehe",
    "huehue=lol",
    "vlw dm=thx a lot",
    "vlw d+=thx a lot",
    "vlw bastante=thx a lot",
    "vlww=thx",
    "vlw=thx",
    "valeu=thx",
    "valeuu=thx",
    "valeu pessoal=thanks everyone",
    "obrigadão=thanks a lot",
    "obrigada=thanks",
    "obrigado=thanks",
    "brigado=thanks",
    "brigada=thanks",
    "agradeço=thanks",
    "obrigado por isso=thanks for that",
    "vlw mn=thanks bro",
    "vlw pela ajuda=thanks for the help",
    "bom dia=gm",
    "bom diaa=gm",
    "boa tarde=good afternoon",
    "boa noite=gn",
    "bnoite=gn",
    "boa noitinha=good night",
    "oi=hi",
    "oii=hi",
    "oiii=hi",
    "ola=hi",
    "olá=hi",
    "opa=yo",
    "op=yo",
    "salve=yo",
    "salve salve=yo",
    "salve pessoal=yo everyone",
    "e aí=what's up",
    "e ai=what's up",
    "eae=what's up",
    "ea=what's up",
    "eo=what's up",
    "e aí tudo bem=what's up",
    "oi gente=hi guys",
    "olá pessoal=hi everyone",
    "oi tudo bem=hi how are you",
    "até mais=see ya",
    "ate mais=see ya",
    "até logo=see ya",
    "ate logo=see ya",
    "até=see ya",
    "ate=see ya",
    "flw d+=see ya",
    "flww=see ya",
    "flw=see ya",
    "falou=see ya",
    "falouu=see ya",
    "tchau=bye",
    "tchauzinho=bye",
    "bye bye=bye",
    "nos vemos=see you",
    "vamo se ver=see you later",
    "me chama no pv=dm me",
    "mermão=bro",
    "mermao=bro",
    "irmão=bro",
    "irmao=bro",
    "mano=bro",
    "man=bro",
    "mn=bro",
    "br=bro",
    "brother=bro",
    "parça=dude",
    "parceiro=buddy",
    "cupincha=buddy",
    "compadre=buddy",
    "chefe=boss",
    "patrão=boss",
    "patrao=boss",
    "cara=dude",
    "galera=guys",
    "gente=guys",
    "pessoal=everyone",
    "grupinho=squad",
    "moleque=kid",
    "moleca=kid",
    "guria=girl",
    "guri=guy",
    "mina=girl",
    "o cara=the guy",
    "a mina=the girl",
    "fulano=someone",
    "ciclano=someone",
    "zé=someone",
    "ze=someone",
    "blzinha=ok",
    "blz=ok",
    "beleza=ok",
    "bele=ok",
    "beleza então=ok then",
    "blz então=ok then",
    "fechado=deal",
    "fechou=deal",
    "fecho=deal",
    "combinado=deal",
    "ctz=for sure",
    "com ctz=for sure",
    "com certeza=for sure",
    "com ctza=for sure",
    "sem dúvida=no doubt",
    "claro=of course",
    "claro que sim=of course",
    "sim=yes",
    "sii=yes",
    "ss=yes",
    "si=yes",
    "não=no",
    "nao=no",
    "na=no",
    "n=no",
    "não não=no way",
    "não mesmo=definitely not",
    "nem ferrando=no way",
    "nem fudendo=no way",
    "de jeito nenhum=no way",
    "hj não=not today",
    "não vou=i'm not going",
    "não quero=i don't want",
    "não posso=i can't",
    "não sei=idk",
    "nsei=idk",
    "nsei não=idk man",
    "sei lá=idk",
    "sei la=idk",
    "sei não=idk",
    "oq foi=what happened",
    "q foi=what happened",
    "q houve=what happened",
    "o que ta rolando=what's going on",
    "o que tá rolando=what's going on",
    "q ta rolando=what's going on",
    "o que é isso=what's this",
    "oq=what",
    "o que=what",
    "o que significa=what does it mean",
    "q quer dizer=what does it mean",
    "pq=why",
    "por que=why",
    "porque=because",
    "por que que=why",
    "qnd=when",
    "quando=when",
    "cm=how",
    "como=how",
    "como assim=what do you mean",
    "cm assim=what do you mean",
    "onde=where",
    "onde vc tá=where are you",
    "e agora=now what",
    "e daí=so what",
    "e pra que=what for",
    "pra que=what for",
    "q tal=how about",
    "brabão=badass",
    "brabo=sick",
    "brabu=sick",
    "fodão=badass",
    "foda=dope",
    "foda d+=dope as hell",
    "foda demais=dope as hell",
    "d+=as hell",
    "demais=as hell",
    "massa=cool",
    "top=nice",
    "show=nice",
    "lindo=beautiful",
    "linda=beautiful",
    "bonito=pretty",
    "bonita=pretty",
    "gato=hot",
    "gata=hot",
    "legal=cool",
    "legal demais=super cool",
    "incrível=incredible",
    "incrivel=incredible",
    "absurdo=insane",
    "insano=insane",
    "doido=crazy",
    "maluco=crazy",
    "maluca=crazy",
    "loko=crazy",
    "louco=crazy",
    "bizarro=weird",
    "esquisito=weird",
    "q legal=that's cool",
    "q bonito=that's pretty",
    "q lindo=that's beautiful",
    "muito bom=really good",
    "muito legal=really cool",
    "vtmc=go to hell",
    "vtnc=go to hell",
    "vai tomar no cu=go to hell",
    "vai se foder=go fuck yourself",
    "se foder=go fuck yourself",
    "foder=fuck",
    "fudeu=fucked up",
    "fudeu comigo=i got screwed",
    "caguei=don't give a damn",
    "merdinha=bullshit",
    "merda=shit",
    "bosta=shit",
    "caralho=damn",
    "caralhos=damn",
    "porra=damn",
    "puta=damn",
    "putaria=bullshit",
    "foda-se=fuck it",
    "foda se=fuck it",
    "cala boca=shut up",
    "cala a boca=shut up",
    "fecha a boca=shut up",
    "silêncio=shut up",
    "boca=shut up",
    "deixa=let",
    "deixa pra lá=let it go",
    "deixa quieto=let it go",
    "não me enche=don't bother me",
    "sai daqui=get out",
    "vai embora=go away",
    "dboa=chill",
    "dbo=chill",
    "de boa=chill",
    "relaxa=relax",
    "relax=relax",
    "calma=calm down",
    "calminha=calm down",
    "tô dboa=i'm chill",
    "tô bem=i'm good",
    "tô mal=i'm not good",
    "tô triste=i'm sad",
    "tô feliz=i'm happy",
    "tô cansado=i'm tired",
    "tô com fome=i'm hungry",
    "tô com sede=i'm thirsty",
    "tô com sono=i'm sleepy",
    "tô doido=i'm going crazy",
    "tô nervoso=i'm nervous",
    "tô puto=i'm pissed",
    "tô de saco cheio=i'm fed up",
    "saco cheio=fed up",
    "sem saco=fed up",
    "tô ansioso=i'm anxious",
    "tô ligado=i'm down",
    "tô fora=i'm out",
    "hj=today",
    "hoje=today",
    "ontem=yesterday",
    "anteontem=the day before yesterday",
    "amanha=tomorrow",
    "amanhã=tomorrow",
    "depois=later",
    "logo=soon",
    "agora=now",
    "agora mesmo=right now",
    "já=already",
    "ja=already",
    "nunca=never",
    "sempre=always",
    "as vezes=sometimes",
    "às vezes=sometimes",
    "de vez em quando=sometimes",
    "daqui a pouco=in a bit",
    "daqui a bit=in a bit",
    "na hora=right away",
    "o quanto antes=asap",
    "gg wp=gg wp",
    "ggwp=gg wp",
    "gg=gg",
    "wp=well played",
    "try hard=tryhard",
    "tryhard=tryhard",
    "noob=noob",
    "nub=noob",
    "pro=pro",
    "pro player=pro player",
    "smurf=smurf",
    "lag=lag",
    "lagou=lagged",
    "travou=froze",
    "crashou=crashed",
    "bugou=glitched",
    "bug=bug",
    "clipou=clipped",
    "fraggou=fragged",
    "vaza=leave",
    "vazou=leaked",
    "ff=gg",
    "desisti=i gave up",
    "desistir=give up",
    "vou ff=i'm out",
    "report=report",
    "banido=banned",
    "ban=ban",
    "hacker=hacker",
    "hack=hack",
    "cheat=cheat",
    "trapaça=cheat",
    "camper=camper",
    "camp=camp",
    "tiltou=tilted",
    "tilt=tilted",
    "rage quit=rage quit",
    "rq=rage quit",
    "afk=afk",
    "ausente=away",
    "idle=idle",
    "on=on",
    "off=off",
    "online=online",
    "offline=offline",
    "pv=dm",
    "privado=private",
    "dm=dm",
    "msg=message",
    "mensagem=message",
    "call=call",
    "chamada=call",
    "voip=call",
    "mic=mic",
    "microfone=mic",
    "fone=headset",
    "headset=headset",
    "sdds=miss you",
    "sdd=miss you",
    "saudade=miss you",
    "to com saudade=i miss you",
    "namorado=boyfriend",
    "namorada=girlfriend",
    "namoro=relationship",
    "crush=crush",
    "paquera=flirting",
    "ficou=hooked up",
    "rolou=happened",
    "beijos=kisses",
    "bjs=kisses",
    "bj=kiss",
    "abraço=hug",
    "abraco=hug",
    "amigo=friend",
    "amiga=friend",
    "melhor amigo=best friend",
    "confia=trust me",
    "confio=i trust you",
    "te amo=love you",
    "amo vc=love you",
    "te adoro=adore you",
    "grana=cash",
    "dinheiro=money",
    "pago=paid",
    "pagar=pay",
    "conta=bill",
    "preço=price",
    "caro=expensive",
    "barato=cheap",
    "promoção=sale",
    "desconto=discount",
    "frete=shipping",
    "entrega=delivery",
    "facu=college",
    "faculdade=college",
    "escola=school",
    "aula=class",
    "trab=work",
    "trampo=work",
    "trabalho=work",
    "serviço=job",
    "prova=test",
    "teste=test",
    "prazo=deadline",
    "deadline=deadline",
    "férias=vacation",
    "ferias=vacation",
    "folga=day off",
    "salário=salary",
    "pagamento=payment",
    "comida=food",
    "comer=eat",
    "fome=hungry",
    "com fome=hungry",
    "sede=thirsty",
    "com sede=thirsty",
    "vamo comer=let's eat",
    "pedir comida=order food",
    "pizza=pizza",
    "hambúrguer=burger",
    "lanche=snack",
    "café=coffee",
    "cafe=coffee",
    "bebida=drink",
    "água=water",
    "pelo amor=come on",
    "pelo amor de deus=for god's sake",
    "meu deus=oh my god",
    "ai meu deus=oh my god",
    "nossa senhora=oh my god",
    "deixa eu=let me",
    "vamo=let's go",
    "vamos=let's go",
    "bora=let's go",
    "vai=go",
    "vem=come",
    "vem cá=come here",
    "olha=look",
    "olha só=look",
    "escuta=listen",
    "pera=wait",
    "espera=wait",
    "segura=hold",
    "segura essa=hold this",
    "tamo=together",
    "tam juntos=we're together",
    "sempre contigo=always with you",
    "conte comigo=count on me",
    "faz sentido=makes sense",
    "não faz sentido=doesn't make sense",
    "tanto faz=whatever",
    "não importa=doesn't matter",
    "sei tanto=idc",
    "tá bom=ok",
    "ta bom=ok",
    "boa sorte=good luck",
    "não faz isso=don't do that",
    "eu sei=i know",
    "não sei não=idk man",
    "que merda=what the hell",
    "q merda=what the hell",
    "q porra=what the hell"
].join("\n");

var BUILTIN_EN_PT_RAW = [
    "lmao=kkkk",
    "lol=kk",
    "lolol=kkkkk",
    "lmaoooo=kkkkkk",
    "hahaha=kkkk",
    "haha=kk",
    "hehe=kk",
    "hehehe=kk",
    "hihi=kk",
    "lmfao=kkkkk",
    "rofl=kkkkk",
    "tysm=vlw demais",
    "thank you so much=vlw demais",
    "thanks a lot=vlw demais",
    "thanks so much=vlw demais",
    "thanks=vlw",
    "thank you=vlw",
    "ty=vlw",
    "tyvm=vlw demais",
    "thx=vlw",
    "thx a lot=vlw demais",
    "much appreciated=vlw",
    "i appreciate it=vlw",
    "no worries=sem prob",
    "you're welcome=sem prob",
    "ur welcome=sem prob",
    "np=sem prob",
    "no problem=sem prob",
    "good morning=bom dia",
    "gm=bom dia",
    "morning=bom dia",
    "good afternoon=boa tarde",
    "good night=boa noite",
    "gn=boa noite",
    "gnn=boa noite",
    "night=boa noite",
    "hi=oi",
    "hey=ei",
    "hey there=ei",
    "hello=oi",
    "yo=salve",
    "yooo=salve",
    "what's up=e aí",
    "wassup=e aí",
    "sup=e aí",
    "wazzup=e aí",
    "how's it going=e aí",
    "how are you=tudo bem",
    "hi guys=oi galera",
    "hello everyone=olá galera",
    "long time no see=faz tempo",
    "see ya=flw",
    "see you=flw",
    "see you later=até mais",
    "cya=flw",
    "cyo=flw",
    "bye=tchau",
    "bye bye=tchau",
    "goodbye=tchau",
    "later=até mais",
    "later gator=até mais",
    "talk to you later=fala depois",
    "catch you later=até mais",
    "i'm out=eu saio",
    "i'm leaving=eu vou embora",
    "gotta go=tenho que ir",
    "ttyl=fala depois",
    "bro=mano",
    "broo=mano",
    "brother=irmão",
    "bruh=cara",
    "dude=cara",
    "dud=cara",
    "mate=cara",
    "pal=buddy",
    "buddy=parceiro",
    "bud=parceiro",
    "man=mn",
    "my man=meu mano",
    "my brother=meu irmão",
    "guys=galera",
    "everyone=galera",
    "y'all=galera",
    "you guys=galera",
    "folks=galera",
    "crowd=galera",
    "squad=galera",
    "crew=galera",
    "kid=moleque",
    "kids=moleques",
    "girl=garota",
    "boy=garoto",
    "chick=garota",
    "gurl=garota",
    "babe=bebê",
    "bae=amor",
    "bestie=melhor amiga",
    "homie=parceiro",
    "homeboy=parceiro",
    "ok=ok",
    "okay=ok",
    "okie=ok",
    "k=ok",
    "sure=com certeza",
    "sure thing=com certeza",
    "of course=claro",
    "ofc=claro",
    "definitely=com certeza",
    "for sure=com ctz",
    "fr fr=sem brincadeira",
    "no doubt=sem dúvida",
    "yep=sim",
    "yeah=sim",
    "yea=sim",
    "ya=sim",
    "yup=sim",
    "yes=sim",
    "yess=sim",
    "nope=não",
    "nah=não",
    "na=não",
    "no=não",
    "not really=não muito",
    "not really tho=não muito",
    "no way=de jeito nenhum",
    "no freaking way=de jeito nenhum",
    "never=nunca",
    "never mind=deixa pra lá",
    "forget it=esquece",
    "forget about it=esquece",
    "doesn't matter=não importa",
    "idc=não me importo",
    "don't care=não me importo",
    "dont care=não me importo",
    "whatever=tanto faz",
    "meh=tanto faz",
    "what=o que",
    "what's=o que é",
    "what happened=o que aconteceu",
    "what's going on=o que ta rolando",
    "what now=e agora",
    "what else=mais o que",
    "what for=pra que",
    "why=por que",
    "why not=por que não",
    "how=como",
    "how come=como assim",
    "how about=que tal",
    "how so=como assim",
    "how's=tudo bem",
    "when=quando",
    "whenever=quando",
    "where=onde",
    "where are you=onde vc ta",
    "where you at=onde vc ta",
    "who=quem",
    "whose=de quem",
    "which=qual",
    "which one=qual",
    "really?=sério?",
    "for real?=sério?",
    "serious?=sério?",
    "are you serious=vc tá sério",
    "you serious=vc sério",
    "are you kidding=vc ta zoando",
    "you kidding me=vc ta zoando",
    "is that so=é mesmo",
    "nice=boa",
    "nice one=boa",
    "cool=boa",
    "sick=brabo",
    "sick af=brabo demais",
    "dope=foda",
    "fire=brabo",
    "lit=brabo",
    "lit af=brabo demais",
    "goated=brabo",
    "goat=brabo",
    "amazing=incrível",
    "awesome=incrível",
    "incredible=incrível",
    "insane=insano",
    "crazy=maluco",
    "wild=maluco",
    "weird=bizarro",
    "odd=esquisito",
    "strange=esquisito",
    "funny=engraçado",
    "hilarious=muito engraçado",
    "beautiful=linda",
    "gorgeous=linda",
    "pretty=bonita",
    "cute=fofa",
    "hot=gostoso",
    "sexy=gostoso",
    "adorable=fofo",
    "sweet=doce",
    "great=ótimo",
    "good=bom",
    "bad=ruim",
    "terrible=péssimo",
    "awful=péssimo",
    "worst=pior",
    "best=melhor",
    "perfect=perfeito",
    "epic=épico",
    "legendary=lendário",
    "wtf=q merda",
    "wtf is that=q merda é essa",
    "brb=já volto",
    "brb d+=já volto",
    "u=vc",
    "ur=seu",
    "omg=nossa",
    "oh my god=nossa",
    "jeez=nossa",
    "yikes=nossa",
    "oof=nossa",
    "smh=nossa",
    "damn=caralho",
    "dammit=caralho",
    "goddamn=caralho",
    "shit=merda",
    "bullshit=merdinha",
    "bs=merdinha",
    "crap=bosta",
    "fuck=foda-se",
    "fuck it=foda-se",
    "fuck off=vai se foder",
    "fuck you=vai se foder",
    "go fuck yourself=vai se foder",
    "fucked up=fodido",
    "screwed up=fodido",
    "go to hell=vai pro inferno",
    "shut up=cala boca",
    "stfu=cala boca",
    "shut the hell up=cala boca",
    "quiet=cala boca",
    "shush=cala boca",
    "get out=sai daqui",
    "get lost=vai embora",
    "leave me alone=me deixa",
    "stop=para",
    "cut it out=para",
    "knock it off=para",
    "chill=dboa",
    "chill out=relaxa",
    "relax=relaxa",
    "calm down=calma",
    "i'm good=tô bem",
    "i'm fine=tô bem",
    "i'm okay=tô bem",
    "i'm not okay=tô mal",
    "i'm sad=tô triste",
    "i'm happy=tô feliz",
    "i'm tired=tô cansado",
    "i'm hungry=tô com fome",
    "i'm thirsty=tô com sede",
    "i'm sleepy=tô com sono",
    "i'm nervous=tô nervoso",
    "i'm pissed=tô puto",
    "i'm mad=tô puto",
    "i'm angry=tô com raiva",
    "i'm fed up=tô de saco cheio",
    "fed up=de saco cheio",
    "sick of it=de saco cheio",
    "i'm done=tô fora",
    "i'm down=tô ligado",
    "i'm in=tô dentro",
    "i'm here=tô aqui",
    "i'm gone=tô indo",
    "today=hoje",
    "tonight=hoje a noite",
    "tomorrow=amanhã",
    "tomorrow morning=amanhã de manhã",
    "yesterday=ontem",
    "the day before yesterday=anteontem",
    "now=agora",
    "right now=agora mesmo",
    "soon=logo",
    "asap=o quanto antes",
    "as soon as possible=o quanto antes",
    "in a bit=daqui a pouco",
    "in a minute=daqui a pouco",
    "already=já",
    "yet=ainda",
    "still=ainda",
    "always=sempre",
    "sometimes=às vezes",
    "often=frequentemente",
    "rarely=raramente",
    "every day=todo dia",
    "all day=o dia todo",
    "all night=a noite toda",
    "weekend=fds",
    "this weekend=esse fds",
    "next weekend=proximo fds",
    "tryhard=try hard",
    "noob=noob",
    "nub=noob",
    "newbie=noob",
    "noobie=noob",
    "pro=pro",
    "pro player=pro player",
    "smurf=smurf",
    "lag=lag",
    "laggy=com lag",
    "lagged=lagou",
    "crashed=crashou",
    "crash=crashou",
    "bug=bug",
    "buggy=bugado",
    "glitch=bug",
    "glitched=bugou",
    "clutch=clutchou",
    "clutched=clutchou",
    "leaked=vazou",
    "leak=vazou",
    "gg=gg",
    "gg wp=boa jogada",
    "ggwp=boa jogada",
    "wp=boa jogada",
    "well played=boa jogada",
    "ff=desisti",
    "i gave up=desisti",
    "giving up=desistindo",
    "report=report",
    "reported=reportei",
    "banned=banido",
    "ban=ban",
    "unban=desbanir",
    "hack=hack",
    "hacker=hacker",
    "cheat=trapaça",
    "cheater=trapaceiro",
    "camper=camper",
    "camping=campando",
    "tilt=tilt",
    "tilted=tiltou",
    "rage quit=rage quit",
    "rq=rage quit",
    "afk=afk",
    "away=ausente",
    "back online=voltei",
    "online=online",
    "offline=offline",
    "on=on",
    "off=off",
    "dm=pv",
    "pm=pv",
    "private=privado",
    "inbox=caixa de entrada",
    "msg=mensagem",
    "message=mensagem",
    "text=msg",
    "texting=mandando msg",
    "call=chamada",
    "phone call=chamada",
    "vc=chamada de voz",
    "voice chat=chamada de voz",
    "mic=mic",
    "microphone=microfone",
    "headset=fone",
    "headphones=fone",
    "keyboard=teclado",
    "mouse=mouse",
    "screen=tela",
    "server=servidor",
    "bot=bot",
    "ping=ping",
    "fps=fps",
    "ily=te amo",
    "ily2=te amo também",
    "i love you=te amo",
    "love you=te amo",
    "love u=te amo",
    "adore you=te adoro",
    "miss you=sdds",
    "miss you too=sdds também",
    "i miss you=to com saudade",
    "so much=saudade demais",
    "crush=crush",
    "have a crush on=tá de crush",
    "flirting=paquera",
    "flirt=paquera",
    "hooked up=ficou",
    "we hooked up=a gente ficou",
    "date=encontro",
    "on a date=num encontro",
    "boyfriend=namorado",
    "girlfriend=namorada",
    "bf=namorado",
    "gf=namorada",
    "relationship=namoro",
    "together=juntos",
    "we're together=tam juntos",
    "kisses=beijos",
    "kiss=beijo",
    "hug=abraço",
    "hugs=abraços",
    "best friend=melhor amigo",
    "friend=amigo",
    "friends=amigos",
    "trust me=confia",
    "i trust you=confio em você",
    "forever=pra sempre",
    "cash=grana",
    "money=dinheiro",
    "bucks=grana",
    "paid=pago",
    "pay=pagar",
    "payment=pagamento",
    "bill=conta",
    "price=preço",
    "expensive=caro",
    "cheap=barato",
    "too expensive=caro demais",
    "sale=promoção",
    "discount=desconto",
    "deal=oferta",
    "shipping=frete",
    "delivery=entrega",
    "order=pedido",
    "refund=reembolso",
    "school=escola",
    "college=faculdade",
    "university=faculdade",
    "class=aula",
    "classes=aulas",
    "study=estudar",
    "studying=estudando",
    "test=prova",
    "exam=prova",
    "homework=dever de casa",
    "assignment=trabalho",
    "deadline=prazo",
    "work=trabalho",
    "working=trabalhando",
    "job=emprego",
    "boss=chefe",
    "salary=salário",
    "paycheck=salário",
    "vacation=férias",
    "holiday=férias",
    "day off=folga",
    "days off=folga",
    "break=pausa",
    "lunch=almoço",
    "dinner=jantar",
    "breakfast=café da manhã",
    "food=comida",
    "eat=comer",
    "eating=comendo",
    "hungry=com fome",
    "thirsty=com sede",
    "sleepy=com sono",
    "drink=bebida",
    "water=água",
    "coffee=café",
    "pizza=pizza",
    "burger=hambúrguer",
    "snack=lanche",
    "restaurant=restaurante",
    "come on=vamo",
    "let's go=vamo",
    "let's do it=vamo fazer",
    "go go go=vamo vamo",
    "wait=espera",
    "wait a second=pera",
    "hold on=pera",
    "hang on=pera",
    "look=olha",
    "look at this=olha só",
    "listen=escuta",
    "listen up=escuta",
    "believe me=acredita",
    "for real=sério",
    "seriously=sério",
    "no kidding=sem brincadeira",
    "i'm kidding=tô zoando",
    "just kidding=só zoando",
    "kidding=zoando",
    "joking=zoando",
    "joke=piada",
    "makes sense=faz sentido",
    "doesn't make sense=não faz sentido",
    "i know=eu sei",
    "i don't know=nsei",
    "dunno=nsei",
    "no clue=nsei",
    "i think=eu acho",
    "i guess=eu acho",
    "maybe=talvez",
    "perhaps=talvez",
    "probably=provavelmente",
    "obviously=claro",
    "anyway=enfim",
    "by the way=aliás",
    "in my opinion=na minha opinião",
    "in my head=na minha cabeça",
    "my bad=minha culpa",
    "my fault=minha culpa",
    "it's fine=tá tudo bem",
    "it's okay=tá tudo bem",
    "all good=td bem",
    "you good?=vc tá bem?",
    "exact=exatamente",
    "exactly=exatamente",
    "right=certo",
    "wrong=errado",
    "true=verdade",
    "false=mentira",
    "lie=mentira",
    "really=realmente",
    "actually=na verdade",
    "literally=literalmente",
    "basically=basicamente"
].join("\n");

    function escapeRe(text) {
        return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    function sortedUnique(pairs) {
        var seen = {};
        return pairs.filter(function (pair) {
            var key = String(pair[0]).toLowerCase();
            if (seen[key]) return false;
            seen[key] = true;
            return true;
        }).sort(function (a, b) { return b[0].length - a[0].length; });
    }

    /** Linhas "origem=destino" escritas pelo usuário; user entries ganham das nativas */
    function parseUserDict(text) {
        return String(text || "").split(/\r?\n/).map(function (line) {
            var i = line.indexOf("=");
            if (i < 1) return null;
            var from = line.slice(0, i).trim();
            var to = line.slice(i + 1).trim();
            if (!from || !to || from.length > 60 || to.length > 60 || /QZSL/.test(from + to)) return null;
            return [from, to];
        }).filter(Boolean);
    }

    var dictCache = { key: null, ptEn: [], enPt: [] };

    function dictionaries() {
        var key = String(setting("dictPTEN")) + "\u0000" + String(setting("dictENPT"));
        if (dictCache.key === key) return dictCache;
        dictCache = {
            key: key,
            ptEn: sortedUnique(parseUserDict(setting("dictPTEN")).concat(parseUserDict(BUILTIN_PT_EN_RAW))),
            enPt: sortedUnique(parseUserDict(setting("dictENPT")).concat(parseUserDict(BUILTIN_EN_PT_RAW)))
        };
        return dictCache;
    }

    /** Troca gírias por marcadores; o tradutor online não mexe nos marcadores */
    function maskSlang(text, dict) {
        var map = {};
        var n = 0;
        var out = String(text);
        for (var i = 0; i < dict.length; i++) {
            var src = dict[i][0], dst = dict[i][1];
            var re = new RegExp("(^|[^\\w])(" + escapeRe(src) + ")(?!\\w)", "gi");
            out = out.replace(re, function (full, prefix, word) {
                var token = "QZSL" + (n++) + "ZQ";
                var upper = word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase();
                map[token] = upper ? dst.charAt(0).toUpperCase() + dst.slice(1) : dst;
                return prefix + token;
            });
        }
        return { text: out, map: map };
    }

    function unmask(text, map) {
        return String(text).replace(/QZSL(\d+)ZQ/gi, function (full) {
            return map[full.toUpperCase()] || map[full] || full;
        });
    }

    /** Heurística simples pra não traduzir PT->PT ou EN->EN */
    function detectLang(text) {
        var t = " " + String(text).toLowerCase() + " ";
        var score = 0;
        if (/[áéíóúãõçêôâ]/i.test(text)) score += 3;
        var pt = ["não", "nao", "você", "voce", "vc", "que", "pra", "pro", "tá", "kk", "vlw", "blz", "mn", "brabo", "dboa", "é", "e aí", "eai", "obrigado", "também", "tambem", "ngm", "foda", "merda", "caralho", "fds", "rolê", "mano", "qro", "nsei", "flw", "salve", "opa", "sei la"];
        var en = ["the", "you", "what", "why", "how", "is ", "are ", "lol", "brb", "wtf", "omg", "idk", "please", "pls", " ur", "gonna", "wanna", "nice", "cool", "bro", "dude", " man", "lmao", "see ya", "thanks"];
        pt.forEach(function (w) { if (t.indexOf(w) !== -1) score += 2; });
        en.forEach(function (w) { if (t.indexOf(w) !== -1) score -= 2; });
        return score > 0 ? "pt" : "en";
    }

    // --------------------------------------------------------- online translation

    function withTimeout(promise, ms) {
        return new Promise(function (resolve, reject) {
            var done = false;
            var timer = setTimeout(function () {
                if (!done) { done = true; reject(new Error("timeout")); }
            }, ms);
            promise.then(function (value) {
                if (!done) { done = true; clearTimeout(timer); resolve(value); }
            }, function (error) {
                if (!done) { done = true; clearTimeout(timer); reject(error); }
            });
        });
    }

    function parseClassic(data) {
        if (!Array.isArray(data) || !Array.isArray(data[0])) return "";
        return data[0].map(function (part) {
            return part && part[0] ? String(part[0]) : "";
        }).join("").trim();
    }

    /** Dois endpoints: o clássico translate.googleapis.com e o usado pelo próprio Endcord */
    function onlineTranslate(text, to) {
        var encoded = encodeURIComponent(text);
        var classic = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + to + "&dt=t&q=" + encoded;
        return withTimeout(
            fetch(classic).then(function (res) {
                if (!res.ok) throw new Error("HTTP " + res.status);
                return res.json();
            }).then(parseClassic),
            12000
        ).then(function (out) {
            if (out) return out;
            throw new Error("resposta vazia");
        }).catch(function () {
            var query = [
                ["params.client", "gtx"],
                ["dataTypes", "TRANSLATION"],
                ["key", "AIzaSyDLEeFI5OtFBwYBIoK_jj5m32rZK5CkCXA"],
                ["query.sourceLanguage", "auto"],
                ["query.targetLanguage", to],
                ["query.text", text]
            ].map(function (pair) {
                return encodeURIComponent(pair[0]) + "=" + encodeURIComponent(pair[1]);
            }).join("&");
            var pa = "https://translate-pa.googleapis.com/v1/translate?" + query;
            return withTimeout(
                fetch(pa).then(function (res) {
                    if (!res.ok) throw new Error("HTTP " + res.status);
                    return res.json();
                }).then(function (data) {
                    return typeof data.translation === "string" ? data.translation.trim() : "";
                }),
                12000
            ).then(function (out) {
                if (out) return out;
                throw new Error("resposta vazia");
            });
        });
    }

    /** mode: "send" (alvo en) ou "receive" (alvo pt) */
    function translateText(text, mode) {
        var lang = detectLang(text);
        if (setting("autoDetect")) {
            if (mode === "send" && lang === "en") return Promise.resolve(text);
            if (mode === "receive" && lang === "pt") return Promise.resolve(text);
        }
        var to = mode === "send" ? "en" : "pt";
        var masked = maskSlang(text, to === "en" ? dictionaries().ptEn : dictionaries().enPt);

        if (!setting("onlineEnabled")) return Promise.resolve(unmask(masked.text, masked.map));

        return onlineTranslate(masked.text, to).then(function (out) {
            return unmask(out || masked.text, masked.map);
        }).catch(function (e) {
            if (!warnedNetwork) {
                warnedNetwork = true;
                toast("🌐 Tradução online falhou; usando só o dicionário", "CircleXIcon-primary");
            }
            log.warn("tradução online falhou, usando dicionário", e);
            return unmask(masked.text, masked.map);
        });
    }

    /** Traduz só texto normal; menções, emoji, links e código ficam byte a byte */
    function translatePreserving(text, mode) {
        var protectedPattern = /(```[\s\S]*?```|`[^`\n]*`|https?:\/\/[^\s<>]+|<@!?\d+>|<@&\d+>|<#\d+>|<a?:[\w~]+:\d+>)/g;
        var parts = String(text).split(protectedPattern);
        return Promise.all(parts.map(function (part, index) {
            if (index % 2 === 1 || !part.trim()) return Promise.resolve(part);
            return translateText(part, mode).then(function (out) { return out || part; });
        })).then(function (translated) { return translated.join(""); });
    }

    // ------------------------------------------------------------------ send

    function patchSend() {
        var actions;
        try { actions = vd.metro.findByProps("sendMessage", "editMessage"); } catch (e) { actions = undefined; }
        if (!actions || typeof actions.sendMessage !== "function") throw new Error("Ações de mensagem não encontradas");

        function rewrite(data) {
            if (!isOn() || !setting("translateSent") || !data || typeof data.content !== "string") return Promise.resolve();
            var content = data.content.trim();
            if (!content || content.length > 2000 || content.charAt(0) === "/") return Promise.resolve();
            if (/^```/.test(content)) return Promise.resolve();
            return translatePreserving(content, "send").then(function (out) {
                if (out && out !== data.content) data.content = out;
            }).catch(function (e) {
                log.error("não foi possível traduzir a mensagem enviada", e);
            });
        }

        unpatches.push(patcher.instead("sendMessage", actions, function (args, original) {
            var self = this;
            return rewrite(args[1]).then(function () { return original.apply(self, args); });
        }));
        unpatches.push(patcher.instead("editMessage", actions, function (args, original) {
            var self = this;
            return rewrite(args[2]).then(function () { return original.apply(self, args); });
        }));
    }

    // --------------------------------------------------------------- incoming

    function redraw(record) {
        if (!record || !record.id) return;
        pendingRedraw.add(record.id);
        setTimeout(function () {
            try {
                FluxDispatcher.dispatch({
                    type: "MESSAGE_UPDATE",
                    message: { id: record.id, channel_id: record.channel_id }
                });
            } catch (e) { /* ignore */ }
        }, 0);
    }

    function patchRows() {
        var RowManager;
        try { RowManager = vd.metro.findByName("RowManager"); } catch (e) { RowManager = undefined; }
        if (!RowManager || typeof RowManager.prototype.generate !== "function") {
            throw new Error("Gerador de mensagens (RowManager) não encontrado");
        }

        unpatches.push(patcher.after("generate", RowManager.prototype, function (args, row) {
            var input = args && args[0];
            var record = input && input.message;
            var native = row && row.type === 1 ? row.message : undefined;
            if (!native || !record || typeof record.content !== "string") return;

            if (pendingRedraw.delete(record.id)) row.changeType = 2;

            if (!isOn() || !setting("translateReceived")) return;
            if (setting("skipOwn") && record.author && String(record.author.id) === myId()) return;

            var content = record.content.trim();
            if (!content || content.length > 2000 || content.charAt(0) === "/") return;

            var key = String(record.id) + "\u0000" + content;
            var cached = translations.get(key);

            if (cached === undefined) {
                translations.set(key, null);
                if (inflight.has(key)) return;
                var job = translatePreserving(content, "receive")
                    .then(function (out) {
                        if (out && out !== content) {
                            translations.set(key, out);
                            redraw(record);
                        } else {
                            translations.set(key, "");
                        }
                    })
                    .catch(function (e) {
                        translations.delete(key);
                        log.error("não foi possível traduzir a mensagem recebida", e);
                        setTimeout(function () { translations.delete(key); }, 30000);
                    })
                    .then(function () { inflight.delete(key); });
                inflight.set(key, job);
                return;
            }

            if (cached && Array.isArray(native.content)) {
                var line = "\n\n🌐 " + cached;
                var last = native.content[native.content.length - 1];
                if (last && last.type === "text" && last.content === line) return;
                native.content = native.content.concat([{ type: "text", content: line }]);
            }
        }));
    }

    // ------------------------------------------------------------ chat button

    function resolveComponents() {
        try {
            var m = moduleAt("modules/chat_input/native/action_buttons/ChatInputActionButton.tsx");
            ChatButton = m && m.default;
            var im = moduleAt("design/components/Icon/native/redesign/generated/LanguageIcon.tsx");
            LanguageIcon = im && im.LanguageIcon;
        } catch (e) { /* botão de texto como fallback */ }
    }

    function TranslateButton() {
        vd.storage.useProxy(store);
        var on = isOn();
        var label = on ? "Slang Translate ligado" : "Slang Translate desligado";

        if (ChatButton) {
            var IconComponent = LanguageIcon
                ? function (props) { return h(LanguageIcon, props); }
                : function () { return h(Text, { style: { fontSize: 16 } }, "🌐"); };
            return h(ChatButton, {
                accessibilityLabel: label,
                accessibilityState: { checked: on },
                IconComponent: IconComponent,
                onPress: toggleEnabled
            });
        }
        return h(Pressable, {
            onPress: toggleEnabled,
            accessibilityRole: "button",
            accessibilityLabel: label,
            style: { justifyContent: "center", alignItems: "center", paddingHorizontal: 6 }
        }, h(Text, { style: { fontSize: 18, opacity: on ? 1 : 0.45 } }, "🌐"));
    }

    function patchChatButton() {
        resolveComponents();
        if (!setting("showButton")) return;
        var paths = [
            { path: "modules/chat_input/native/action_buttons/ChatInputRightActions.tsx", side: "right" },
            { path: "modules/chat_input/native/action_buttons/ChatInputActions.tsx", side: "left" }
        ];
        for (var i = 0; i < paths.length; i++) {
            var mod = moduleAt(paths[i].path);
            var comp = mod && mod.default;
            var holder = null, name = null;
            if (typeof comp === "function") { holder = mod; name = "default"; }
            else if (comp && typeof comp.type === "function") { holder = comp; name = "type"; }
            else if (comp && comp.type && typeof comp.type.render === "function") { holder = comp.type; name = "render"; }
            else if (comp && typeof comp.render === "function") { holder = comp; name = "render"; }
            if (!holder) continue;

            var side = paths[i].side;
            var key = "endcord-slang-translate-" + side;
            unpatches.push(patcher.after(name, holder, function (args, tree) {
                try {
                    var node = vd.utils.findInReactTree(tree, function (n) {
                        return n && n.props && Array.isArray(n.props.children);
                    });
                    if (!node) return tree;
                    var children = node.props.children;
                    for (var j = children.length - 1; j >= 0; j--) {
                        if (children[j] && children[j].key === key) children.splice(j, 1);
                    }
                    if (setting("showButton")) {
                        var el = h(TranslateButton, { key: key });
                        if (side === "right") children.push(el);
                        else children.unshift(el);
                    }
                } catch (e) {
                    log.error("falha ao adicionar botão na barra de chat", e);
                }
                return tree;
            }));
            return;
        }
        log.warn("barra de chat não encontrada; use as configurações para ligar/desligar");
    }

    // --------------------------------------------------------------- settings

    function SwitchRow(p) {
        return h(View, {
            style: { flexDirection: "row", alignItems: "center", paddingVertical: 10 }
        },
            h(View, { style: { flex: 1, paddingRight: 12 } },
                h(Text, { style: { color: "#f2f3f5", fontSize: 15, fontWeight: "600" } }, p.label),
                p.sub ? h(Text, { style: { color: "#b5bac1", fontSize: 12, marginTop: 2 } }, p.sub) : null
            ),
            h(Switch, {
                value: !!p.value,
                onValueChange: p.onChange,
                trackColor: { false: "#4e5058", true: "#5865f2" },
                thumbColor: "#ffffff"
            })
        );
    }

    function Field(p) {
        return h(View, { style: { marginTop: 12 } },
            h(Text, { style: { color: "#b5bac1", fontSize: 12, marginBottom: 6 } }, p.label),
            h(TextInput, {
                value: String(p.value || ""),
                onChangeText: p.onChange,
                placeholder: p.placeholder,
                placeholderTextColor: "#80848e",
                autoCapitalize: "none",
                autoCorrect: false,
                multiline: !!p.multiline,
                style: {
                    backgroundColor: "#1e1f22", color: "#f2f3f5", borderRadius: 10,
                    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14,
                    minHeight: p.multiline ? 110 : 42, textAlignVertical: p.multiline ? "top" : "center"
                }
            })
        );
    }

    function Settings() {
        vd.storage.useProxy(store);
        var dicts = dictionaries();

        function test() {
            toast("🌐 Testando...");
            translateText("o que ta rolando mn? kk", "send").then(function (out) {
                vd.ui.alerts.showConfirmationAlert({
                    title: "Slang Translate · teste",
                    content: "Idioma detectado: " + detectLang("o que ta rolando mn? kk") +
                        "\nPT: o que ta rolando mn? kk\n\nEN: " + out +
                        "\n\nDicionário: " + dicts.ptEn.length + " PT→EN / " + dicts.enPt.length + " EN→PT",
                    confirmText: "OK",
                    cancelText: "Fechar",
                    onConfirm: function () { }
                });
            }).catch(function (e) {
                toast("🌐 Erro: " + (e && e.message ? e.message : String(e)), "CircleXIcon-primary");
            });
        }

        return h(ScrollView, {
            style: { flex: 1, backgroundColor: "#2b2d31" },
            contentContainerStyle: { padding: 16, paddingBottom: 40 },
            keyboardShouldPersistTaps: "handled"
        },
            h(Text, { style: { color: "#f2f3f5", fontSize: 20, fontWeight: "800" } }, "🌐 Slang Translate"),
            h(Text, { style: { color: "#b5bac1", fontSize: 12, marginTop: 4, lineHeight: 17 } },
                "Dicionário PT↔EN editável + tradução automática sem chave. Envio PT→EN, recebimento EN→PT. Sem preview: a mensagem vai direto."),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 16 } },
                h(SwitchRow, { label: "Tradução ligada", sub: "Mesmo controle do botão 🌐", value: isOn(), onChange: function (v) { store.enabled = v; } }),
                h(SwitchRow, { label: "Traduzir o que eu envio", sub: "PT-BR -> EN", value: !!setting("translateSent"), onChange: function (v) { store.translateSent = v; } }),
                h(SwitchRow, { label: "Traduzir o que recebo", sub: "EN -> PT-BR, aparece abaixo do original", value: !!setting("translateReceived"), onChange: function (v) { store.translateReceived = v; } }),
                h(SwitchRow, { label: "Detectar idioma automaticamente", sub: "Não traduz PT->PT nem EN->EN", value: !!setting("autoDetect"), onChange: function (v) { store.autoDetect = v; } }),
                h(SwitchRow, { label: "Não traduzir minhas próprias mensagens", value: !!setting("skipOwn"), onChange: function (v) { store.skipOwn = v; } }),
                h(SwitchRow, { label: "Mostrar botão na barra", value: !!setting("showButton"), onChange: function (v) { store.showButton = v; } }),
                h(SwitchRow, { label: "Tradução online (Google)", sub: "Desligado = só dicionário, funciona offline", value: !!setting("onlineEnabled"), onChange: function (v) { store.onlineEnabled = v; warnedNetwork = false; } })
            ),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 14 } },
                h(Text, { style: { color: "#f2f3f5", fontSize: 15, fontWeight: "700" } }, "Dicionário PT → EN"),
                h(Text, { style: { color: "#80848e", fontSize: 11, marginTop: 3 } }, dicts.ptEn.length + " termos. Uma por linha: origem=destino"),
                h(Field, {
                    label: "Suas gírias PT → EN",
                    value: setting("dictPTEN"),
                    multiline: true,
                    placeholder: "kk=lol\nvlw=thx\nbrabo=sick",
                    onChange: function (v) { store.dictPTEN = v; }
                })
            ),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 14 } },
                h(Text, { style: { color: "#f2f3f5", fontSize: 15, fontWeight: "700" } }, "Dicionário EN → PT"),
                h(Text, { style: { color: "#80848e", fontSize: 11, marginTop: 3 } }, dicts.enPt.length + " termos. Uma por linha: origem=destino"),
                h(Field, {
                    label: "Suas gírias EN → PT",
                    value: setting("dictENPT"),
                    multiline: true,
                    placeholder: "lol=kk\nbrb=já volto\nnp=sem prob",
                    onChange: function (v) { store.dictENPT = v; }
                })
            ),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 14 } },
                h(Pressable, {
                    onPress: test,
                    style: { backgroundColor: "#5865f2", borderRadius: 10, paddingVertical: 12, alignItems: "center" }
                }, h(Text, { style: { color: "#fff", fontWeight: "700" } }, "Testar tradução")),
                h(Text, { style: { color: "#80848e", fontSize: 11, marginTop: 10, lineHeight: 16 } },
                    "Seus termos têm prioridade sobre os nativos. Se o Google falhar, o plugin traduz só com o dicionário e avisa uma vez.")
            )
        );
    }

    // -------------------------------------------------------------- lifecycle

    return {
        onLoad: function () {
            initSettings();
            try { patchSend(); }
            catch (e) { log.error("não foi possível interceptar o envio", e); toast("🌐 Envio: " + e.message, "CircleXIcon-primary"); }
            try { patchRows(); }
            catch (e) { log.error("não foi possível interceptar mensagens recebidas", e); toast("🌐 Recebidas: " + e.message, "CircleXIcon-primary"); }
            try { patchChatButton(); }
            catch (e) { log.error("não foi possível adicionar o botão", e); }
        },

        onUnload: function () {
            unpatches.slice().forEach(function (u) { try { u(); } catch (e) { /* ignore */ } });
            unpatches.length = 0;
            translations.clear();
            inflight.clear();
            pendingRedraw.clear();
        },

        settings: Settings
    };
})()
