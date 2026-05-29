import { Page } from "@dynatrace/strato-components-preview/layouts";
import React from "react";
import { Route, Routes } from "react-router-dom";
import { Explore } from "./pages/Explore";
import { Header } from "./components/Header";
import { Home } from "./pages/Home";

export const App = () => {
  return (
    <Page>
      <Page.Header>
        <Header />
      </Page.Header>
      <Page.Main>
        <Routes>
          <Route path="/" element={<Home activeTab="overview" />} />
          <Route path="/traces" element={<Home activeTab="traces" />} />
          <Route path="/logs" element={<Home activeTab="logs" />} />
          <Route path="/metrics" element={<Home activeTab="metrics" />} />
          <Route path="/cost" element={<Home activeTab="cost" />} />
          <Route path="/explore" element={<Explore />} />
        </Routes>
      </Page.Main>
    </Page>
  );
};
