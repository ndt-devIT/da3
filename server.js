const app = require("./app");
const { sequelize } = require("./models");

const PORT = process.env.PORT || 3000;

const cors = require("cors");
app.use(cors({
  origin: "http://localhost:5000", // hoặc frontend của bạn đang chạy ở đâu
  credentials: true
}));

sequelize.sync({ alter: true }).then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
});
