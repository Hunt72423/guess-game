const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());


// =======================
// MySQL (Cloud Ready)
// =======================
const db = mysql.createConnection({
  host: process.env.MYSQLHOST,
  user: process.env.MYSQLUSER,
  password: process.env.MYSQLPASSWORD,
  database: process.env.MYSQLDATABASE,
  port: process.env.MYSQLPORT
});

db.connect(err=>{
  if(err){
    console.log("❌ DB ERROR:",err);
  }
  else{
    console.log("✅ MySQL Connected");
  }
});


// =======================
// เลขลับ
// =======================
let secret = randomNumber();

function randomNumber(){
  return Math.floor(Math.random()*100)+1;
}


// =======================
// สมัคร
// =======================
app.post("/register",(req,res)=>{

  const { username } = req.body;

  if(!username)
    return res.json({error:"กรอกชื่อก่อน"});

 db.query(
  "SELECT * FROM players WHERE username=?",
  [username],
  (err, rows) => {

    if(err){
      console.log("DB QUERY ERROR:", err);
      return res.json({ error: "DB Error" });
    }

    if(!rows || rows.length === 0){
      return res.json({ error: "ไม่พบผู้เล่น" });
    }

    const p = rows[0];

});


// =======================
// ทายเลข
// =======================
app.post("/guess",(req,res)=>{

  const { username, number } = req.body;

  if(!username || !number)
    return res.json({error:"ข้อมูลไม่ครบ"});

  db.query(
    "SELECT * FROM players WHERE username=?",
    [username],
    (err,rows)=>{

      if(err || rows.length===0)
        return res.json({error:"ไม่พบผู้เล่น"});

      const p = rows[0];

      let newAttempt = p.attempt + 1;
      let result = "";
      let win = false;


      if(number == secret){
        result = "🎯 ถูกต้อง!";
        win = true;
      }
      else if(number < secret){
        result = "⬆️ ต่ำไป";
      }
      else{
        result = "⬇️ สูงไป";
      }


      // ถ้าถูก
      if(win){

        let best = p.best_attempt;

        if(best === null || newAttempt < best){
          best = newAttempt;
        }

        db.query(`
          UPDATE players
          SET attempt=0,
              best_attempt=?
          WHERE id=?
        `,
        [best,p.id]);

        // เลขใหม่
        secret = randomNumber();

      }
      else{

        db.query(`
          UPDATE players
          SET attempt=?
          WHERE id=?
        `,
        [newAttempt,p.id]);

      }


      res.json({
        result,
        attempt:newAttempt,
        win
      });

    }
  );
});


// =======================
// Leaderboard
// =======================
app.get("/leaderboard",(req,res)=>{

  db.query(`
    SELECT username,best_attempt
    FROM players
    WHERE best_attempt IS NOT NULL
    ORDER BY best_attempt ASC
    LIMIT 50
  `,
  (err,rows)=>{
    if(err) return res.json([]);
    res.json(rows);
  });

});


// =======================
// หน้าเว็บ
// =======================
app.get("/",(req,res)=>{

res.send(`

<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Guess Number Online</title>

<style>

body{
  margin:0;
  font-family: Arial;
  background:#020617;
  color:white;
}

#container{
  display:flex;
  height:100vh;
}

#game{
  flex:2;
  padding:30px;
  text-align:center;
}

#leader{
  flex:1;
  background:#020617;
  border-left:2px solid #1e293b;
  padding:20px;
  overflow-y:auto;
}

h1{ color:#22c55e; }

input{
  padding:8px;
  font-size:18px;
  width:150px;
}

button{
  padding:10px 20px;
  margin:5px;
  font-size:16px;
  border-radius:8px;
  border:none;
  cursor:pointer;
  background:#2563eb;
  color:white;
}

button:hover{
  background:#1d4ed8;
}

#result{
  margin-top:15px;
  font-size:20px;
  color:gold;
}

.rank{
  padding:10px;
  border-bottom:1px solid #1e293b;
}

.rank:first-child{
  background:#065f46;
  color:#facc15;
  font-weight:bold;
}

</style>
</head>


<body>

<div id="container">

  <div id="game">

    <h1>🎯 Guess The Number</h1>

    <input id="user" placeholder="ชื่อผู้เล่น">

    <br><br>

    <button onclick="register()">สมัคร</button>

    <br><br>

    <input id="num" type="number" min="1" max="100" placeholder="1-100">

    <button onclick="guess()">ทาย</button>

    <div id="result"></div>

  </div>


  <div id="leader">

    <h2>🏆 Leaderboard</h2>

    <div id="board"></div>

  </div>

</div>


<script>

let username = "";

async function register(){

  username = user.value.trim();

  if(!username){
    alert("กรอกชื่อก่อน");
    return;
  }

  await fetch("/register",{
    method:"POST",
    headers:{
      "Content-Type":"application/json"
    },
    body:JSON.stringify({username})
  });

  alert("สมัครแล้ว");
}


async function guess(){

  if(!username){
    alert("สมัครก่อน");
    return;
  }

  let n = num.value;

  if(!n || n<1 || n>100){
    alert("ใส่เลข 1-100");
    return;
  }

  let r = await fetch("/guess",{
    method:"POST",
    headers:{
      "Content-Type":"application/json"
    },
    body:JSON.stringify({
      username,
      number:n
    })
  });

  let d = await r.json();

  if(d.win){
    result.innerText =
     "🎉 ถูกแล้ว! ใช้ไป "+d.attempt+" ครั้ง";
  }
  else{
    result.innerText =
     d.result+" | ครั้งที่ "+d.attempt;
  }

}


async function loadBoard(){

  let r = await fetch("/leaderboard");

  let data = await r.json();

  let html = "";

  data.forEach((p,i)=>{

    html += \`
      <div class="rank">
        \${i+1}. <b>\${p.username}</b><br>
        ใช้ไป: \${p.best_attempt} ครั้ง
      </div>
    \`;

  });

  board.innerHTML = html;
}


// รีเฟรชทุก 5 วิ
setInterval(loadBoard,5000);

loadBoard();

</script>

</body>
</html>

`);

});


// =======================
// PORT สำหรับ Cloud
// =======================
const PORT = process.env.PORT || 3000;

app.listen(PORT,()=>{
  console.log("🚀 Server running on port",PORT);
});

