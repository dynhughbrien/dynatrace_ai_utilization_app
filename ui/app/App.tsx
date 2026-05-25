import { Page } from "@dynatrace/strato-components-preview/layouts";
import React from "react";
import { Route, Routes } from "react-router-dom";
import { Explore } from "./pages/Explore";
import { Header } from "./components/Header";
import { Home } from "./pages/Home";
import { Cost } from "./pages/Cost";

export const App = () => {
  return (
    <Page>
      <Page.Header>
        <Header />
      </Page.Header>
      <Page.Main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/cost" element={<Cost />} />
        </Routes>
      </Page.Main>
    </Page>
  );
};
