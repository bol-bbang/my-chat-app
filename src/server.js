const express = require("express");
const { createServer } = require("http");
const { Server } = require("socket.io");
const { createAdapter } = require("@socket.io/redis-adapter");
const Redis = require("ioredis");

const path = require("path");
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

// 정적 파일 경로 설정 (CSS, JS 등을 위해)
app.use(express.static(path.join(__dirname, "../public")));

// 라우팅
app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/login.html"));
});

// 1. Redis 연결 설정 (보조 주방장들 사이의 게시판)
const pubClient = new Redis({ host: "localhost", port: 6379 });
const subClient = pubClient.duplicate();

// 2. Socket.io에 Redis 어댑터 장착 (여러 프로세스 대응)
io.adapter(createAdapter(pubClient, subClient));

// 3. 정적 파일 서빙 (HTML 파일 등을 보여줌)
app.use(express.static("public"));

// 4. 채팅 연결 로직
io.on("connection", (socket) => {
  console.log("유저 접속됨:", socket.id);

  // 방 입장 (소켓연결)
  socket.on("joinRoom", (data) => {
    socket.join(data.roomId);
    console.log(
      `${socket.id} : ${data.email}님이 ${data.roomId}방에 입장했습니다.`,
    );
  });

  socket.on("subscribeRoom", (data) => {
    // 방금 들어온 사람을 포함해 "그 방에 있는 모든 사람"에게 알림 전송
    io.to(data.roomId).emit("subscribe", {
      user: data.user,
    });
  });

  // 메시지 받기 및 전달
  socket.on("chatMessage", (data) => {
    // data: { roomId: 'room1', message: '안녕!' }
    // 해당 방에 있는 모든 유저(다른 서버 접속자 포함)에게 메시지 전송
    io.to(data.roomId).emit("message", {
      roomId: data.roomId,
      user: data.email,
      text: data.message,
    });
    console.log(`chatMessage : ${data.roomId}, ${data.email}, ${data.message}`);
  });

  socket.on("disconnect", () => {
    console.log("유저 나감:", socket.id);
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`서버가 http://localhost:${PORT} 에서 작동중입니다.`);
});
