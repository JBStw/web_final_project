# 網頁程式期末專案
# 考古題論壇

## 成員
01457003 詹秉順 (帳號:JBStw) <br>
01457029 羅子桓 (帳號:jerry960202-hue) <br>
01457038 趙士鋆 (帳號:chaozzz-0) <br>

## 功能

### 登入
- 每個使用者可以註冊自己的帳號
- 登入後可以直接進入考古題網站
- 沒有登入也可以使用匿名進入(只可讀資料，修改、更新、上傳都需要登入)

### 主畫面(考古題網站)
- 可以選擇課程，並進入該課程的歷年考古題，接著可以在考古題的下面進行留言
- 登入的人可以有權限對課程或是考古題新增修改或是刪除(修改和刪除必須是同一個人發布的)

## 技術層面
- 帳號管理: 資料庫儲存的部分，密碼使用bcrypt單向雜湊，確保資料庫洩漏後，密碼無法被直接讀取
- 登入管理: 登入成功後，會在本地端LocalStorage存放使用者名稱還有，登入後發放的token
- 權限管理: 以登入時取得的token為鑰匙，有些路由僅接受有帶token的請求(除了read)，登出時馬上刪掉LocalStorage的內容
- 考古題網站頁面: 頁面跳轉時使用傳參數方式進行資料溝通，目的頁面根據參數呼叫資料庫的資料並動態載入內容
- 資料庫使用: User_accounts/Lessons/Exams/Comment/Note collection，Note是最初未來測試的(未來開發新功能也可能會用到，所以還保留著)
- 後端: 不含測試路由共有20個路由，每一個collection包含五個路由(CRUD and ReadAll)
- 部署: 前後端接架在render上，資料庫建立在MongoDB上

## 環境設定與啟動步驟
- 後端架在render上
- 分支都選擇main
  
### 步驟
- branch: 選擇 /backend
- build command: 輸入 npm install
- start cammand: 輸入 npm start

### 環境設定 (填入自己的金鑰)
- JWT_SECRET
- MONGODB_URI

### 前端
- branch: 選擇 /frontend

## API 文件摘要
[開啟API的md說明檔](https://github.com/JBStw/web_final_project/blob/main/API_FUNCTION.md)

## AI工具說明
- gemini, claude
- 路由結構撰寫
- js動態生成html的教學
- 格式問題

## 系統架構
- 使用者端：前台網站、登入畫面
- 後端：後端 API、處理前端請求(登入後發放token、登入請求、修改刪除權限利用token核對、詳細請看API文件摘要)
- 資料與儲存：mongoDB配合後端陸游的撰寫



